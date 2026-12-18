import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';
import { authenticate } from './auth.middleware.js';

export const authRouter = Router();
const loginSchema = z.object({ email: z.string().email().max(254).transform(v => v.trim().toLowerCase()), password: z.string().min(1).max(128) }).strict();
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/api' };

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new ApiError(500, 'CONFIGURATION_ERROR', 'Authentication is not configured securely.');
  return secret;
}

authRouter.post('/login', async (req, res, next) => {
  try {
    const input = loginSchema.safeParse(req.body);
    if (!input.success) throw new ApiError(400, 'VALIDATION_ERROR', 'Provide a valid email and password.');
    const user = await prisma.user.findUnique({ where: { email: input.data.email } });
    if (!user || !(await bcrypt.compare(input.data.password, user.passwordHash))) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    const sid = randomUUID();
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
    await prisma.authSession.create({ data: { id: sid, userId: user.id, expiresAt } });
    const token = jwt.sign({ sid, role: user.role, departmentId: user.departmentId }, jwtSecret(), { subject: user.id, expiresIn: '8h', issuer: '4arks-api', audience: '4arks-client', algorithm: 'HS256' });
    res.cookie('4arks_session', token, { ...cookieOptions, expires: expiresAt });
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, departmentId: user.departmentId } });
  } catch (error) { next(error); }
});

authRouter.get('/demo-accounts', (_req, res) => {
  // Enabling this intentionally publishes demo credentials to all visitors.
  const publishPasswords = process.env.PUBLIC_DEMO_LOGIN === 'true';
  const accounts = [
    { label: 'Admin', role: 'ADMIN', email: 'admin@demo.com', password: publishPasswords ? process.env.DEMO_ADMIN_PASSWORD : undefined },
    { label: 'Department Head', role: 'DEPARTMENT_HEAD', email: 'hod@demo.com', password: publishPasswords ? process.env.DEMO_HOD_PASSWORD : undefined },
    { label: 'Staff', role: 'STAFF', email: 'staff@demo.com', password: publishPasswords ? process.env.DEMO_STAFF_PASSWORD : undefined },
  ];
  res.set('Cache-Control', 'no-store').json({ accounts });
});

authRouter.post('/logout', authenticate, async (req, res, next) => {
  try {
    const token = req.cookies?.['4arks_session'];
    const claims = jwt.decode(token) as { sid?: string } | null;
    if (claims?.sid) await prisma.authSession.deleteMany({ where: { id: claims.sid } });
    res.clearCookie('4arks_session', cookieOptions);
    res.status(204).end();
  } catch (error) { next(error); }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.sub }, select: { id: true, name: true, email: true, role: true, departmentId: true } });
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Account no longer exists.');
    res.json({ user });
  } catch (error) { next(error); }
});
