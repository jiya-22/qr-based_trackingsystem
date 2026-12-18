import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ApiError } from '../../lib/errors.js';

const claimsSchema = z.object({ sub: z.string(), sid: z.string(), role: z.enum(['ADMIN', 'DEPARTMENT_HEAD', 'STAFF']), departmentId: z.string().nullable() });
export type AuthUser = z.infer<typeof claimsSchema>;
declare global { namespace Express { interface Request { user?: AuthUser } } }

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.['4arks_session'];
    if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.');
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');
    const parsed = claimsSchema.safeParse(jwt.verify(token, secret, { algorithms: ['HS256'], issuer: '4arks-api', audience: '4arks-client' }));
    if (!parsed.success) throw new ApiError(401, 'UNAUTHENTICATED', 'Invalid authentication token.');
    const session = await prisma.authSession.findFirst({ where: { id: parsed.data.sid, userId: parsed.data.sub, expiresAt: { gt: new Date() } }, include: { user: true } });
    if (!session) throw new ApiError(401, 'UNAUTHENTICATED', 'Session expired or revoked.');
    req.user = { ...parsed.data, role: session.user.role, departmentId: session.user.departmentId };
    next();
  } catch (error) {
    next(error instanceof ApiError ? error : new ApiError(401, 'UNAUTHENTICATED', 'Invalid or expired authentication token.'));
  }
}

export function authorize(...roles: AuthUser['role'][]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    if (!roles.includes(req.user.role)) return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
    next();
  };
}

// Apply this to future resource routes; never accept scope from a client-supplied department ID.
export function requireSelfOrDepartmentScope(req: Request, userId: string, departmentId?: string | null) {
  const actor = req.user;
  if (!actor) throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.');
  if (actor.role === 'ADMIN') return;
  if (actor.role === 'DEPARTMENT_HEAD' && !!actor.departmentId && actor.departmentId === departmentId) return;
  if (actor.role === 'STAFF' && actor.sub === userId) return;
  throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this resource.');
}
