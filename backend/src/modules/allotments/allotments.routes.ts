import { Router, type Request, type Response, type NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { authenticate } from '../auth/auth.middleware.js';

export const allotmentsRouter = Router();
allotmentsRouter.use(authenticate);

const changeSchema = z.object({ assetId: z.string().min(1), departmentId: z.string().min(1), staffId: z.string().min(1).nullable(), assignedAt: z.string().datetime().optional() }).strict();
const filters = (query: Record<string, unknown>) => ({ departmentId: query.departmentId ? String(query.departmentId) : undefined, staffId: query.staffId ? String(query.staffId) : undefined, assetId: query.assetId ? String(query.assetId) : undefined });

function fail(status: number, code: string, message: string): never { throw new ApiError(status, code, message); }
function canAccessDepartment(actor: NonNullable<Express.Request['user']>, departmentId: string | null) {
  if (actor.role === 'ADMIN') return;
  if (!departmentId || actor.departmentId !== departmentId) fail(403, 'FORBIDDEN', 'Cannot manipulate another department’s assets.');
}

async function changeAsset(req: Request, res: Response, next: NextFunction, action: 'ALLOT' | 'TRANSFER' | 'RETURN') {
  try {
    const actor = req.user!;
    if (actor.role === 'STAFF') fail(403, 'FORBIDDEN', 'Staff cannot allot or transfer assets.');
    const parsed = changeSchema.safeParse(req.body);
    if (!parsed.success) fail(400, 'VALIDATION_ERROR', parsed.error.issues.map(x => x.message).join('; '));
    const input = parsed.data;
    const result = await prisma.$transaction(async tx => {
      // Serialize all modifications to this asset, including attempts made by separate API instances.
      const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`SELECT "id" FROM "Asset" WHERE "id" = ${input.assetId} FOR UPDATE`);
      if (!locked.length) fail(404, 'NOT_FOUND', 'Asset not found.');
      const asset = await tx.asset.findUniqueOrThrow({ where: { id: input.assetId } });
      canAccessDepartment(actor, asset.departmentId);
      const active = await tx.allotment.findFirst({ where: { assetId: asset.id, returnedAt: null } });
      if (action === 'ALLOT' && active) fail(409, 'ASSET_ALREADY_ALLOTTED', 'Asset is already allotted. Transfer or return it first.');
      if (action !== 'ALLOT' && !active) fail(409, 'ASSET_NOT_ALLOTTED', 'Asset has no active allotment to transfer or return.');
      const department = await tx.department.findUnique({ where: { id: input.departmentId } });
      if (!department) fail(400, 'INVALID_DEPARTMENT', 'Selected department does not exist.');
      if (action === 'RETURN' && input.staffId !== null) fail(400, 'VALIDATION_ERROR', 'Returning to store requires staffId to be null.');
      if (action !== 'RETURN' && !input.staffId) fail(400, 'VALIDATION_ERROR', 'A staff member is required.');
      if (actor.role === 'DEPARTMENT_HEAD') {
        canAccessDepartment(actor, department.id);
        if (active) canAccessDepartment(actor, active.departmentId);
      }
      let staff: { id: string; departmentId: string | null } | null = null;
      if (input.staffId) {
        staff = await tx.user.findUnique({ where: { id: input.staffId }, select: { id: true, departmentId: true } });
        if (!staff || (await tx.user.findUnique({ where: { id: input.staffId }, select: { role: true } }))?.role !== 'STAFF') fail(400, 'INVALID_STAFF', 'Selected staff member does not exist or is not staff.');
        if (staff.departmentId !== department.id) fail(400, 'STAFF_DEPARTMENT_MISMATCH', 'Staff member must belong to the selected department.');
      }
      if (active) await tx.allotment.update({ where: { id: active.id }, data: { returnedAt: new Date() } });
      const assignedAt = input.assignedAt ? new Date(input.assignedAt) : new Date();
      if (input.staffId) await tx.allotment.create({ data: { assetId: asset.id, departmentId: department.id, staffId: input.staffId, assignedAt } });
      const updated = await tx.asset.update({ where: { id: asset.id }, data: { departmentId: department.id, status: input.staffId ? 'ALLOTTED' : 'AVAILABLE' } });
      // History timestamp records when the operation happened; assignedAt is separately user-provided custody metadata.
      await tx.assetHistory.create({ data: { assetId: asset.id, previousDepartmentId: asset.departmentId, newDepartmentId: department.id, previousStaffId: active?.staffId ?? null, newStaffId: input.staffId, action, performedById: actor.sub } });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 30000, timeout: 60000 });
    res.status(action === 'ALLOT' ? 201 : 200).json({ asset: result });
  } catch (error) {
    const serializationFailure = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2010' && ['40001', '40P01'].includes(String(error.meta?.code));
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2002' || error.code === 'P2034' || serializationFailure)) return next(new ApiError(409, 'CONCURRENT_ASSIGNMENT', 'Another assignment was made concurrently. Refresh and try again.'));
    next(error);
  }
}

allotmentsRouter.post('/allot', (req, res, next) => changeAsset(req, res, next, 'ALLOT'));
allotmentsRouter.post('/transfer', (req, res, next) => changeAsset(req, res, next, 'TRANSFER'));
allotmentsRouter.post('/return', (req, res, next) => changeAsset(req, res, next, 'RETURN'));

allotmentsRouter.get('/lookups', async (req, res, next) => {
  try {
    const actor = req.user!;
    const departmentWhere = actor.role === 'DEPARTMENT_HEAD' ? { id: actor.departmentId ?? '' } : {};
    const [departments, staff, assets] = await Promise.all([
      prisma.department.findMany({ where: departmentWhere, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
      prisma.user.findMany({ where: { role: 'STAFF', ...(actor.role === 'DEPARTMENT_HEAD' ? { departmentId: actor.departmentId } : {}) }, orderBy: { name: 'asc' }, select: { id: true, name: true, departmentId: true } }),
      prisma.asset.findMany({ where: { ...(actor.role === 'DEPARTMENT_HEAD' ? { departmentId: actor.departmentId } : {}), ...(actor.role === 'STAFF' ? { allotments: { some: { staffId: actor.sub, returnedAt: null } } } : {}) }, orderBy: { assetCode: 'asc' }, select: { id: true, name: true, assetCode: true, departmentId: true, status: true } }),
    ]);
    res.json({ departments, staff, assets });
  } catch (error) { next(error); }
});

allotmentsRouter.get('/', async (req, res, next) => {
  try {
    const actor = req.user!; const f = filters(req.query as Record<string, unknown>);
    if (actor.role === 'DEPARTMENT_HEAD' && f.departmentId && f.departmentId !== actor.departmentId) fail(403, 'FORBIDDEN', 'Cannot view another department.');
    const where: Prisma.AllotmentWhereInput = { returnedAt: null, ...(actor.role === 'DEPARTMENT_HEAD' ? { departmentId: actor.departmentId ?? '' } : {}), ...(f.departmentId ? { departmentId: f.departmentId } : {}), ...(f.staffId ? { staffId: f.staffId } : {}), ...(actor.role === 'STAFF' ? { AND: [{ staffId: actor.sub }] } : {}), ...(f.assetId ? { assetId: f.assetId } : {}) };
    res.json({ data: await prisma.allotment.findMany({ where, orderBy: { assignedAt: 'desc' }, include: { asset: { select: { id: true, name: true, assetCode: true } }, department: { select: { id: true, name: true } }, staff: { select: { id: true, name: true } } } }) });
  } catch (error) { next(error); }
});

allotmentsRouter.get('/history', async (req, res, next) => {
  try {
    const actor = req.user!; const f = filters(req.query as Record<string, unknown>);
    if (actor.role === 'DEPARTMENT_HEAD' && f.departmentId && f.departmentId !== actor.departmentId) fail(403, 'FORBIDDEN', 'Cannot view another department.');
    const and: Prisma.AssetHistoryWhereInput[] = [];
    if (actor.role === 'DEPARTMENT_HEAD') and.push({ OR: [{ previousDepartmentId: actor.departmentId }, { newDepartmentId: actor.departmentId }] });
    if (actor.role === 'STAFF') and.push({ OR: [{ previousStaffId: actor.sub }, { newStaffId: actor.sub }] });
    if (f.staffId) and.push({ OR: [{ previousStaffId: f.staffId }, { newStaffId: f.staffId }] });
    if (f.departmentId) and.push({ OR: [{ previousDepartmentId: f.departmentId }, { newDepartmentId: f.departmentId }] });
    const where: Prisma.AssetHistoryWhereInput = { ...(f.assetId ? { assetId: f.assetId } : {}), ...(and.length ? { AND: and } : {}) };
    const data = await prisma.assetHistory.findMany({ where, orderBy: { timestamp: 'desc' }, take: 250, include: { asset: { select: { id: true, name: true, assetCode: true } }, previousDepartment: { select: { name: true } }, newDepartment: { select: { name: true } }, previousStaff: { select: { name: true } }, newStaff: { select: { name: true } }, performedBy: { select: { name: true } } } });
    res.json({ data });
  } catch (error) { next(error); }
});
