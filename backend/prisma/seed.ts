import { config } from 'dotenv';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Prisma, PrismaClient, Role, AssetStatus } from '@prisma/client';

// Supports both `npm run db:seed` from the repository root and direct workspace use.
config({ path: resolve(process.cwd(), '.env') });
config({ path: resolve(process.cwd(), '../.env'), override: false });

const prisma = new PrismaClient();
const passwordFor = (key: string) => {
  const password = process.env[key];
  if (!password || password.length < 16) {
    throw new Error(`${key} must be set privately and contain at least 16 characters.`);
  }
  return password;
};

async function main() {
  const passwords = {
    admin: passwordFor('DEMO_ADMIN_PASSWORD'),
    hod: passwordFor('DEMO_HOD_PASSWORD'),
    staff: passwordFor('DEMO_STAFF_PASSWORD'),
  };
  const hashes = {
    admin: await bcrypt.hash(passwords.admin, 12),
    hod: await bcrypt.hash(passwords.hod, 12),
    staff: await bcrypt.hash(passwords.staff, 12),
  };
  // Drop plaintext references before any database writes; no credentials are logged.
  passwords.admin = passwords.hod = passwords.staff = '';

  await prisma.$transaction(async tx => {
    const science = await tx.department.upsert({
      where: { code: 'SCI' },
      update: { name: 'School of Applied Sciences' },
      create: { id: 'demo-dept-sci', code: 'SCI', name: 'School of Applied Sciences' },
    });
    const computing = await tx.department.upsert({
      where: { code: 'COMP' },
      update: { name: 'Department of Computing' },
      create: { id: 'demo-dept-comp', code: 'COMP', name: 'Department of Computing' },
    });

    const users = [
      { id: 'demo-admin', name: 'Demo Administrator', email: 'admin@demo.com', role: Role.ADMIN, departmentId: null, passwordHash: hashes.admin },
      { id: 'demo-hod', name: 'Demo Computing Head', email: 'hod@demo.com', role: Role.DEPARTMENT_HEAD, departmentId: computing.id, passwordHash: hashes.hod },
      { id: 'demo-staff', name: 'Demo Lab Technician', email: 'staff@demo.com', role: Role.STAFF, departmentId: computing.id, passwordHash: hashes.staff },
      { id: 'demo-science-staff', name: 'Demo Science Technician', email: 'science.staff@demo.com', role: Role.STAFF, departmentId: science.id, passwordHash: await bcrypt.hash(randomBytes(32).toString('base64url'), 12) },
    ] as const;
    for (const user of users) {
      await tx.user.upsert({
        where: { email: user.email },
        update: { name: user.name, role: user.role, departmentId: user.departmentId, passwordHash: user.passwordHash },
        create: user,
      });
    }
    const [admin, staff] = await Promise.all([
      tx.user.findUniqueOrThrow({ where: { email: 'admin@demo.com' } }),
      tx.user.findUniqueOrThrow({ where: { email: 'staff@demo.com' } }),
    ]);

    const assets = [
      { code: 'SCI-MIC-001', name: 'Digital microscope', category: 'Laboratory equipment', departmentId: science.id, room: 'Science Lab 1', status: AssetStatus.AVAILABLE, cost: new Prisma.Decimal('1840.00') },
      { code: 'SCI-BAL-002', name: 'Precision balance', category: 'Laboratory equipment', departmentId: science.id, room: 'Science Lab 2', status: AssetStatus.MAINTENANCE, cost: new Prisma.Decimal('720.00') },
      { code: 'SCI-PRJ-003', name: 'Portable projector', category: 'AV equipment', departmentId: science.id, room: 'Lecture Hall B', status: AssetStatus.RETIRED, cost: new Prisma.Decimal('560.00') },
      { code: 'COMP-PC-014', name: 'Workstation computer', category: 'Computer', departmentId: computing.id, room: 'Computing Lab 1', status: AssetStatus.ALLOTTED, cost: new Prisma.Decimal('1120.00') },
      { code: 'COMP-LTP-022', name: 'Staff laptop', category: 'Computer', departmentId: computing.id, room: 'Computing Office', status: AssetStatus.ALLOTTED, cost: new Prisma.Decimal('980.00') },
      { code: 'COMP-CHR-031', name: 'Ergonomic lab chair', category: 'Furniture', departmentId: computing.id, room: 'Computing Lab 2', status: AssetStatus.AVAILABLE, cost: new Prisma.Decimal('145.00') },
    ] as const;
    for (const [index, asset] of assets.entries()) {
      const record = await tx.asset.upsert({
        where: { assetCode: asset.code },
        update: { name: asset.name, category: asset.category, departmentId: asset.departmentId, room: asset.room, status: asset.status, cost: asset.cost, purchaseDate: new Date(`2023-0${index + 1}-15T12:00:00Z`) },
        create: { id: `demo-asset-${index + 1}`, assetCode: asset.code, name: asset.name, category: asset.category, departmentId: asset.departmentId, room: asset.room, status: asset.status, cost: asset.cost, purchaseDate: new Date(`2023-0${index + 1}-15T12:00:00Z`) },
      });
      const assignedStaff = asset.code === 'COMP-PC-014' || asset.code === 'COMP-LTP-022' ? staff.id : null;
      if (assignedStaff) {
        await tx.allotment.upsert({
          where: { id: `demo-allotment-${index + 1}` },
          update: { assetId: record.id, departmentId: asset.departmentId, staffId: assignedStaff, returnedAt: null },
          create: { id: `demo-allotment-${index + 1}`, assetId: record.id, departmentId: asset.departmentId, staffId: assignedStaff, assignedAt: new Date('2025-02-12T10:00:00Z') },
        });
      }
      // createMany(skipDuplicates) is essential: an upsert would issue an UPDATE
      // on conflict and the database's immutable-history trigger correctly rejects it.
      await tx.assetHistory.createMany({
        skipDuplicates: true,
        data: [{
          id: `demo-history-${index + 1}`, assetId: record.id, newDepartmentId: asset.departmentId,
          newStaffId: assignedStaff, performedById: admin.id, action: `DEMO_SEED: registered ${asset.code}`,
          timestamp: new Date(`2025-02-${String(12 + index).padStart(2, '0')}T10:00:00Z`),
        }],
      });
    }
  }, { maxWait: 10_000, timeout: 60_000 });
  console.log('Demo departments, users, assets, allotments and history are ready.');
}

main()
  .catch(error => { console.error('Demo seed failed:', error instanceof Error ? error.message : 'Unknown error'); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); });
