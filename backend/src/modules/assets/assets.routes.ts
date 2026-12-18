import { Router } from 'express';
import { Prisma, AssetStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { authenticate } from '../auth/auth.middleware.js';
import QRCode from 'qrcode';

const publicBase = () => (process.env.PUBLIC_APP_URL ?? process.env.FRONTEND_URL ?? 'http://localhost:3000').replace(/\/$/, '');
// Accept generated AST-YYYY-NNNN identifiers and established seeded codes
// such as SCI-MIC-001 / COMP-PC-014, without accepting arbitrary path input.
const codePattern = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/;

// Deliberately public and field allow-listed: never return the Prisma asset record here.
export const publicAssetRouter = Router();
publicAssetRouter.get('/:code', async (req, res, next) => {
  try {
    const code = String(req.params.code);
    if (code.length > 64 || !codePattern.test(code)) throw new ApiError(400, 'INVALID_ASSET_CODE', 'Asset code is invalid.');
    const asset = await prisma.asset.findUnique({ where: { assetCode: code }, select: { name: true, assetCode: true, category: true, room: true, status: true, department: { select: { name: true } } } });
    if (!asset) throw new ApiError(404, 'NOT_FOUND', 'Asset not found.');
    res.setHeader('Cache-Control', 'no-store');
    res.json({ asset: { name: asset.name, assetCode: asset.assetCode, category: asset.category, department: asset.department?.name ?? null, room: asset.room, status: asset.status } });
  } catch (error) { next(error); }
});

export const assetsRouter = Router();
assetsRouter.use(authenticate);

assetsRouter.get('/qr-labels', async (req, res, next) => {
  try {
    const assets = await prisma.asset.findMany({ where: scope(req.user!), orderBy: { assetCode: 'asc' }, select: { id: true, assetCode: true, name: true, qrCodeRef: true } });
    const labels = await Promise.all(assets.map(async asset => {
      const url = `${publicBase()}/scan/${asset.assetCode}`;
      if (asset.qrCodeRef !== url) await prisma.asset.update({ where: { id: asset.id }, data: { qrCodeRef: url } });
      return { id: asset.id, assetCode: asset.assetCode, name: asset.name, url, image: await QRCode.toDataURL(url, { width: 320, margin: 2 }) };
    }));
    res.json({ labels });
  } catch (error) { next(error); }
});

assetsRouter.get('/:id/qr.png', async (req, res, next) => {
  try {
    const asset = await prisma.asset.findFirst({ where: { id: req.params.id, ...scope(req.user!) }, select: { id: true, assetCode: true, qrCodeRef: true } });
    if (!asset) throw new ApiError(404, 'NOT_FOUND', 'Asset not found.');
    const url = `${publicBase()}/scan/${asset.assetCode}`;
    if (asset.qrCodeRef !== url) await prisma.asset.update({ where: { id: asset.id }, data: { qrCodeRef: url } });
    res.type('png').setHeader('Content-Disposition', `attachment; filename="${asset.assetCode}.png"`);
    res.send(await QRCode.toBuffer(url, { type: 'png', width: 640, margin: 2 }));
  } catch (error) { next(error); }
});

const statusSchema = z.nativeEnum(AssetStatus);
const createSchema = z.object({
  name: z.string().trim().min(1).max(200), category: z.string().trim().min(1).max(100),
  purchaseDate: z.string().date(), cost: z.number().finite().nonnegative(),
  departmentId: z.string().min(1).optional(), room: z.string().trim().max(100).nullable().optional(),
  status: statusSchema.optional(),
}).strict();
const updateSchema = createSchema.partial().refine(v => Object.keys(v).length > 0, 'At least one field is required.');

function badRequest(message: string): never { throw new ApiError(400, 'VALIDATION_ERROR', message); }
function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) badRequest(result.error.issues.map(issue => issue.message).join('; '));
  return result.data;
}
function scope(user: NonNullable<Express.Request['user']>): Prisma.AssetWhereInput {
  if (user.role === 'DEPARTMENT_HEAD') {
    if (!user.departmentId) throw new ApiError(403, 'FORBIDDEN', 'Your account has no department.');
    return { departmentId: user.departmentId };
  }
  if (user.role === 'STAFF') return { allotments: { some: { staffId: user.sub, returnedAt: null } } };
  return {};
}
function handleDbError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') throw new ApiError(409, 'DUPLICATE_VALUE', 'Asset code or QR reference already exists.');
    if (error.code === 'P2025') throw new ApiError(404, 'NOT_FOUND', 'Asset not found.');
    if (error.code === 'P2003') throw new ApiError(400, 'INVALID_REFERENCE', 'The selected department does not exist.');
  }
  throw error;
}

assetsRouter.post('/', async (req, res, next) => {
  try {
    const actor = req.user!;
    if (actor.role === 'STAFF') throw new ApiError(403, 'FORBIDDEN', 'Staff cannot create assets.');
    const input = parse(createSchema, req.body);
    const departmentId = actor.role === 'DEPARTMENT_HEAD' ? actor.departmentId : input.departmentId;
    if (!departmentId) badRequest('departmentId is required.');
    await prisma.department.findUniqueOrThrow({ where: { id: departmentId } }).catch(e => { throw new ApiError(400, 'INVALID_DEPARTMENT', 'Department does not exist.'); });
    const asset = await prisma.$transaction(async tx => {
      // Transaction-scoped lock serializes code allocation across all API instances.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(42026001)`;
      const year = new Date().getFullYear();
      const prefix = `AST-${year}-`;
      const latest = await tx.asset.findFirst({ where: { assetCode: { startsWith: prefix } }, orderBy: { assetCode: 'desc' }, select: { assetCode: true } });
      const sequence = latest ? Number(latest.assetCode.slice(prefix.length)) + 1 : 1;
      const assetCode = `${prefix}${String(sequence).padStart(4, '0')}`;
      const qrCodeRef = `${publicBase()}/scan/${assetCode}`;
      return tx.asset.create({ data: { ...input, purchaseDate: new Date(input.purchaseDate), cost: new Prisma.Decimal(input.cost), departmentId, assetCode, qrCodeRef } });
    }, { maxWait: 30_000, timeout: 60_000 });
    res.status(201).json({ asset });
  } catch (e) { try { handleDbError(e); } catch (err) { next(err); } }
});

assetsRouter.get('/', async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1), limit = Number(req.query.limit ?? 20);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) badRequest('page must be >= 1 and limit must be 1-100.');
    const actor = req.user!;
    const where: Prisma.AssetWhereInput = { ...scope(actor) };
    if (req.query.departmentId && actor.role === 'ADMIN') where.departmentId = String(req.query.departmentId);
    if (req.query.category) where.category = String(req.query.category);
    if (req.query.status) { const status = statusSchema.safeParse(req.query.status); if (!status.success) badRequest('Invalid asset status.'); where.status = status.data; }
    if (req.query.search) where.OR = [{ name: { contains: String(req.query.search), mode: 'insensitive' } }, { assetCode: { contains: String(req.query.search), mode: 'insensitive' } }];
    const [total, assets] = await prisma.$transaction([prisma.asset.count({ where }), prisma.asset.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit })]);
    res.json({ data: assets, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (e) { next(e); }
});

assetsRouter.get('/:id', async (req, res, next) => {
  try {
    const asset = await prisma.asset.findFirst({ where: { id: req.params.id, ...scope(req.user!) }, include: { department: true } });
    if (!asset) throw new ApiError(404, 'NOT_FOUND', 'Asset not found.');
    res.json({ asset });
  } catch (e) { next(e); }
});

assetsRouter.put('/:id', async (req, res, next) => {
  try {
    const actor = req.user!;
    if (actor.role === 'STAFF') throw new ApiError(403, 'FORBIDDEN', 'Staff cannot edit assets.');
    const input = parse(updateSchema, req.body);
    const existing = await prisma.asset.findFirst({ where: { id: req.params.id, ...scope(actor) } });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Asset not found.');
    if (actor.role === 'DEPARTMENT_HEAD' && input.departmentId && input.departmentId !== actor.departmentId) throw new ApiError(403, 'FORBIDDEN', 'Cannot move an asset outside your department.');
    const { departmentId, ...fields } = input;
    const asset = await prisma.asset.update({ where: { id: existing.id }, data: { ...fields, ...(departmentId ? { departmentId } : {}), ...(input.purchaseDate ? { purchaseDate: new Date(input.purchaseDate) } : {}), ...(input.cost !== undefined ? { cost: new Prisma.Decimal(input.cost) } : {}) } });
    res.json({ asset });
  } catch (e) { try { handleDbError(e); } catch (err) { next(err); } }
});

assetsRouter.delete('/:id', async (req, res, next) => {
  try {
    const actor = req.user!;
    if (actor.role === 'STAFF') throw new ApiError(403, 'FORBIDDEN', 'Staff cannot delete assets.');
    const asset = await prisma.asset.findFirst({ where: { id: req.params.id, ...scope(actor) }, select: { id: true } });
    if (!asset) throw new ApiError(404, 'NOT_FOUND', 'Asset not found.');
    const [history, allotments] = await Promise.all([prisma.assetHistory.count({ where: { assetId: asset.id } }), prisma.allotment.count({ where: { assetId: asset.id } })]);
    if (history || allotments) throw new ApiError(409, 'ASSET_HAS_HISTORY', 'Assets with history or allotment records cannot be deleted.');
    await prisma.asset.delete({ where: { id: asset.id } });
    res.status(204).end();
  } catch (e) { try { handleDbError(e); } catch (err) { next(err); } }
});
