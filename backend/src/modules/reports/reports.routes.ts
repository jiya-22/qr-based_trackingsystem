import { Router } from 'express';
import { AssetStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { authenticate } from '../auth/auth.middleware.js';

export const reportsRouter = Router();
reportsRouter.use(authenticate);

const statusSchema = z.nativeEnum(AssetStatus);

function filters(query: Record<string, unknown>, actor: NonNullable<Express.Request['user']>) {
  const parsed = z.object({
    departmentId: z.string().trim().min(1).max(100).optional(),
    status: statusSchema.optional(),
  }).strict().safeParse(query);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid report filter.');

  const { departmentId, status } = parsed.data;
  if (actor.role === 'DEPARTMENT_HEAD' && !actor.departmentId) {
    throw new ApiError(403, 'FORBIDDEN', 'Your account has no department.');
  }
  if (actor.role !== 'ADMIN' && departmentId && departmentId !== actor.departmentId) {
    throw new ApiError(403, 'FORBIDDEN', 'Cannot access another department’s report.');
  }

  return {
    departmentId: actor.role === 'ADMIN' ? departmentId : actor.departmentId ?? undefined,
    status,
  };
}

function whereFor(actor: NonNullable<Express.Request['user']>, f: ReturnType<typeof filters>): Prisma.AssetWhereInput {
  return {
    ...(actor.role === 'DEPARTMENT_HEAD' ? { departmentId: actor.departmentId ?? '' } : {}),
    ...(actor.role === 'STAFF' ? { allotments: { some: { staffId: actor.sub, returnedAt: null } } } : {}),
    ...(f.departmentId ? { departmentId: f.departmentId } : {}),
    ...(f.status ? { status: f.status } : {}),
  };
}

async function validateDepartment(departmentId: string | undefined) {
  if (departmentId && !await prisma.department.findUnique({ where: { id: departmentId }, select: { id: true } })) {
    throw new ApiError(400, 'INVALID_DEPARTMENT', 'Selected department does not exist.');
  }
}

const emptyStatuses = () => Object.fromEntries(Object.values(AssetStatus).map(status => [status, 0])) as Record<AssetStatus, number>;

async function getReport(actor: NonNullable<Express.Request['user']>, f: ReturnType<typeof filters>) {
  const where = whereFor(actor, f);
  const breakdownDepartmentsWhere: Prisma.DepartmentWhereInput =
    actor.role === 'ADMIN' ? (f.departmentId ? { id: f.departmentId } : {})
      : actor.role === 'DEPARTMENT_HEAD' ? { id: actor.departmentId ?? '' }
        : { id: { in: [] } };
  const filterDepartmentsWhere: Prisma.DepartmentWhereInput =
    actor.role === 'ADMIN' ? {} : { id: actor.departmentId ?? '' };
  const underRepairWhere: Prisma.AssetWhereInput =
    f.status && f.status !== AssetStatus.MAINTENANCE
      ? { id: { in: [] } }
      : { ...where, status: AssetStatus.MAINTENANCE };

  const [totalAssets, statusGroups, departmentGroups, breakdownDepartments, filterDepartments, underRepair] = await Promise.all([
    prisma.asset.count({ where }),
    prisma.asset.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.asset.groupBy({ by: ['departmentId', 'status'], where, _count: { _all: true } }),
    prisma.department.findMany({ where: breakdownDepartmentsWhere, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    prisma.department.findMany({ where: filterDepartmentsWhere, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    prisma.asset.findMany({
      where: underRepairWhere,
      orderBy: { assetCode: 'asc' },
      select: { assetCode: true, name: true, category: true, room: true, status: true, department: { select: { name: true } } },
    }),
  ]);

  const statusCounts = emptyStatuses();
  for (const group of statusGroups) statusCounts[group.status] = group._count._all;

  const names = new Map(breakdownDepartments.map(department => [department.id, department.name]));
  const byDepartment = new Map<string, { departmentId: string | null; department: string; total: number; statuses: Record<AssetStatus, number> }>();
  for (const row of departmentGroups) {
    const key = row.departmentId ?? 'unassigned';
    const item = byDepartment.get(key) ?? {
      departmentId: row.departmentId,
      department: row.departmentId ? names.get(row.departmentId) ?? 'Department' : 'Unassigned',
      total: 0,
      statuses: emptyStatuses(),
    };
    item.statuses[row.status] = row._count._all;
    item.total += row._count._all;
    byDepartment.set(key, item);
  }
  // Empty departments are shown to admins and heads only; staff see no department zeros.
  for (const department of breakdownDepartments) {
    if (!byDepartment.has(department.id)) byDepartment.set(department.id, {
      departmentId: department.id,
      department: department.name,
      total: 0,
      statuses: emptyStatuses(),
    });
  }

  return {
    summary: { totalAssets, underRepair: statusCounts.MAINTENANCE, statusCounts },
    departments: [...byDepartment.values()].sort((a, b) => a.department.localeCompare(b.department)),
    underRepairAssets: underRepair.map(asset => ({
      assetCode: asset.assetCode,
      name: asset.name,
      category: asset.category,
      room: asset.room,
      status: asset.status,
      department: asset.department?.name ?? 'Unassigned',
    })),
    filterOptions: { departments: filterDepartments },
  };
}

reportsRouter.get('/', async (req, res, next) => {
  try {
    const f = filters(req.query as Record<string, unknown>, req.user!);
    await validateDepartment(f.departmentId);
    res.json(await getReport(req.user!, f));
  } catch (error) { next(error); }
});

function csvCell(value: unknown) {
  let text = String(value ?? '');
  if (/^\s*[=+\-@]/.test(text) || /^[\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

reportsRouter.get('/export.csv', async (req, res, next) => {
  try {
    const f = filters(req.query as Record<string, unknown>, req.user!);
    await validateDepartment(f.departmentId);
    const rows = await prisma.asset.findMany({
      where: whereFor(req.user!, f),
      orderBy: { assetCode: 'asc' },
      select: { assetCode: true, name: true, category: true, department: { select: { name: true } }, status: true, room: true },
    });
    const csv = [
      ['Asset Code', 'Asset Name', 'Category', 'Department', 'Status', 'Room'],
      ...rows.map(row => [row.assetCode, row.name, row.category, row.department?.name ?? 'Unassigned', row.status, row.room ?? '']),
    ].map(row => row.map(csvCell).join(',')).join('\r\n');
    res.type('text/csv')
      .setHeader('Content-Disposition', 'attachment; filename="asset-report.csv"')
      .send(`\uFEFF${csv}\r\n`);
  } catch (error) { next(error); }
});
