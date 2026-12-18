import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { AssetStatus } from '@prisma/client';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const passed: string[] = [];
const pass = (name: string) => passed.push(name);
const env = (key: string) => {
  const value = process.env[key];
  assert(value, `Missing configured ${key}`);
  return value;
};
const server = createServer(createApp());

type StatusCounts = Record<AssetStatus, number>;
type ReportBody = {
  summary: { totalAssets: number; underRepair: number; statusCounts: StatusCounts };
  departments: Array<{ departmentId: string | null; department: string; total: number; statuses: StatusCounts }>;
  underRepairAssets: Array<{ assetCode: string; status: string }>;
  filterOptions: { departments: Array<{ id: string; name: string }> };
};

async function main() {
  const [hod, staff] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { email: 'hod@demo.com' }, select: { departmentId: true } }),
    prisma.user.findUniqueOrThrow({ where: { email: 'staff@demo.com' }, select: { id: true, departmentId: true } }),
  ]);
  const createdSessionIds: string[] = [];
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/api`;

  async function login(email: string, password: string) {
    const response = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie')?.split(';')[0];
    assert(cookie);
    const token = cookie.slice(cookie.indexOf('=') + 1);
    const claims = jwt.decode(token) as { sid?: string } | null;
    assert(claims?.sid);
    createdSessionIds.push(claims.sid);
    return cookie;
  }

  const admin = await login('admin@demo.com', env('DEMO_ADMIN_PASSWORD'));
  const head = await login('hod@demo.com', env('DEMO_HOD_PASSWORD'));
  const staffCookie = await login('staff@demo.com', env('DEMO_STAFF_PASSWORD'));
  const call = (cookie: string, path: string) =>
    fetch(`${base}${path}`, { headers: { cookie }, cache: 'no-store' });

  let temporaryAssetId: string | undefined;
  let temporaryDepartmentId: string | undefined;
  try {
    const [departmentGroups, statusGroups, departmentStatusGroups, allDepartments] = await Promise.all([
      prisma.asset.groupBy({ by: ['departmentId'], _count: { _all: true } }),
      prisma.asset.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.asset.groupBy({ by: ['departmentId', 'status'], _count: { _all: true } }),
      prisma.department.count(),
    ]);

    const adminResponse = await call(admin, '/reports');
    assert.equal(adminResponse.status, 200);
    const adminReport = await adminResponse.json() as ReportBody;
    assert.equal(adminReport.summary.totalAssets, await prisma.asset.count());
    assert.equal(adminReport.filterOptions.departments.length, allDepartments);
    for (const group of statusGroups) {
      assert.equal(adminReport.summary.statusCounts[group.status], group._count._all);
    }
    for (const group of departmentGroups) {
      assert.equal(
        adminReport.departments.find(department => department.departmentId === group.departmentId)?.total,
        group._count._all,
      );
    }
    for (const row of departmentStatusGroups) {
      const department = adminReport.departments.find(item => item.departmentId === row.departmentId);
      assert.equal(department?.statuses[row.status], row._count._all);
    }
    pass('Admin sees all assets and accurate department/status aggregates');

    const filterDepartment = staff.departmentId;
    assert(filterDepartment);
    const filterStatus = statusGroups[0]?.status ?? AssetStatus.AVAILABLE;
    const filteredResponse = await call(admin, `/reports?departmentId=${filterDepartment}&status=${filterStatus}`);
    assert.equal(filteredResponse.status, 200);
    const filtered = await filteredResponse.json() as ReportBody;
    const filteredCount = await prisma.asset.count({ where: { departmentId: filterDepartment, status: filterStatus } });
    assert.equal(filtered.summary.totalAssets, filteredCount);
    assert.equal(filtered.summary.statusCounts[filterStatus], filteredCount);
    for (const key of Object.values(AssetStatus)) {
      if (key !== filterStatus) assert.equal(filtered.summary.statusCounts[key], 0);
    }
    assert(filtered.departments.every(department => department.departmentId === filterDepartment));
    assert.equal(filtered.filterOptions.departments.length, allDepartments);
    if (filterStatus !== AssetStatus.MAINTENANCE) {
      assert.equal(filtered.summary.underRepair, 0);
      assert.deepEqual(filtered.underRepairAssets, []);
    }
    pass('Admin department/status filters scope all aggregates and preserve department options');

    const headResponse = await call(head, '/reports');
    assert.equal(headResponse.status, 200);
    const headReport = await headResponse.json() as ReportBody;
    assert.equal(headReport.summary.totalAssets, await prisma.asset.count({ where: { departmentId: hod.departmentId } }));
    assert(headReport.departments.every(department => department.departmentId === hod.departmentId));
    assert(headReport.filterOptions.departments.every(department => department.id === hod.departmentId));
    const otherDepartment = await prisma.department.findFirstOrThrow({ where: { id: { not: hod.departmentId ?? '' } } });
    const unauthorizedHeadFilter = await call(head, `/reports?departmentId=${otherDepartment.id}`);
    assert.equal(unauthorizedHeadFilter.status, 403);
    pass('Department Head is restricted to own department');

    const staffResponse = await call(staffCookie, '/reports');
    assert.equal(staffResponse.status, 200);
    const staffReport = await staffResponse.json() as ReportBody;
    const assigned = await prisma.asset.count({ where: { allotments: { some: { staffId: staff.id, returnedAt: null } } } });
    assert.equal(staffReport.summary.totalAssets, assigned);
    assert(staffReport.departments.every(department => department.departmentId === staff.departmentId));
    assert(staffReport.filterOptions.departments.every(department => department.id === staff.departmentId));
    assert.equal((await call(staffCookie, `/reports?departmentId=${otherDepartment.id}`)).status, 403);
    pass('Staff receives assigned-asset-only data and cannot query another department');

    const maintenanceCount = await prisma.asset.count({ where: { status: AssetStatus.MAINTENANCE } });
    const repairResponse = await call(admin, '/reports?status=MAINTENANCE');
    assert.equal(repairResponse.status, 200);
    const repair = await repairResponse.json() as ReportBody;
    assert.equal(repair.summary.underRepair, maintenanceCount);
    assert.equal(repair.underRepairAssets.length, maintenanceCount);
    assert(repair.underRepairAssets.every(asset => asset.status === 'MAINTENANCE'));
    const availableResponse = await call(admin, `/reports?status=${AssetStatus.AVAILABLE}`);
    const available = await availableResponse.json() as ReportBody;
    assert.equal(available.summary.underRepair, 0);
    assert.deepEqual(available.underRepairAssets, []);
    pass('Under-repair listing contains MAINTENANCE assets only and respects status filters');

    assert.equal((await call(admin, '/reports?status=NOT_A_STATUS')).status, 400);
    assert.equal((await call(admin, '/reports?departmentId=missing-department')).status, 400);
    assert.equal((await call(admin, '/reports/export.csv?status=NOT_A_STATUS')).status, 400);
    pass('Invalid status and department filters return validation errors');

    const emptyDepartment = await prisma.department.create({
      data: {
        name: `Report Empty ${randomUUID().slice(0, 8)}`,
        code: `RPT${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`,
      },
    });
    temporaryDepartmentId = emptyDepartment.id;
    const emptyResponse = await call(admin, `/reports?departmentId=${emptyDepartment.id}`);
    assert.equal(emptyResponse.status, 200);
    const empty = await emptyResponse.json() as ReportBody;
    assert.equal(empty.summary.totalAssets, 0);
    assert.equal(empty.departments[0]?.total, 0);
    assert.deepEqual(empty.underRepairAssets, []);
    assert.equal(empty.filterOptions.departments.length, allDepartments + 1);
    pass('Empty report results return zero summaries and empty lists');

    const testCode = `RPT-${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
    const asset = await prisma.asset.create({
      data: {
        assetCode: testCode,
        name: '=HYPERLINK("https://invalid.test")',
        category: 'Verification',
        departmentId: staff.departmentId ?? undefined,
      },
    });
    temporaryAssetId = asset.id;
    const csvResponse = await call(admin, '/reports/export.csv');
    const csv = await csvResponse.text();
    assert.equal(csvResponse.status, 200);
    assert.match(csvResponse.headers.get('content-type') ?? '', /text\/csv/);
    assert.match(csvResponse.headers.get('content-disposition') ?? '', /attachment; filename="asset-report\.csv"/);
    assert.match(csv, /^\uFEFF?"Asset Code","Asset Name","Category","Department","Status","Room"\r\n/);
    assert(csv.includes(testCode));
    assert(csv.includes("'=HYPERLINK"));
    assert.equal((await call(staffCookie, `/reports/export.csv?departmentId=${otherDepartment.id}`)).status, 403);

    const ownAsset = await prisma.asset.findFirst({ where: { departmentId: filterDepartment }, select: { assetCode: true } });
    const otherAsset = await prisma.asset.findFirst({ where: { departmentId: { not: filterDepartment } }, select: { assetCode: true } });
    const headCsv = await (await call(head, '/reports/export.csv')).text();
    if (ownAsset) assert(headCsv.includes(ownAsset.assetCode));
    if (otherAsset) assert(!headCsv.includes(otherAsset.assetCode));

    const assignedCodes = await prisma.allotment.findMany({
      where: { staffId: staff.id, returnedAt: null },
      select: { asset: { select: { assetCode: true } } },
    });
    const staffCsv = await (await call(staffCookie, '/reports/export.csv')).text();
    for (const item of assignedCodes) assert(staffCsv.includes(item.asset.assetCode));
    const unassignedToStaff = await prisma.asset.findFirst({
      where: { allotments: { none: { staffId: staff.id, returnedAt: null } } },
      select: { assetCode: true },
    });
    if (unassignedToStaff) assert(!staffCsv.includes(unassignedToStaff.assetCode));
    pass('CSV headers/content are correct, formulas are neutralized, and role-scoped export authorization is enforced');
  } finally {
    if (temporaryAssetId) await prisma.asset.deleteMany({ where: { id: temporaryAssetId } });
    if (temporaryDepartmentId) await prisma.department.deleteMany({ where: { id: temporaryDepartmentId } });
    if (createdSessionIds.length) {
      await prisma.authSession.deleteMany({ where: { id: { in: createdSessionIds } } });
    }
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await prisma.$disconnect();
  }
  console.log(JSON.stringify({ passed }));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
