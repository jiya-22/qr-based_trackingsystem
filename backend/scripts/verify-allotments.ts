import 'dotenv/config';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const verify = (name: string, ok: boolean, detail?: string) => { results.push({ name, ok, detail }); if (!ok) throw new Error(`FAILED: ${name}${detail ? ` (${detail})` : ''}`); };
const expectStatus = (response: Response, status: number, name: string) => verify(name, response.status === status, `expected ${status}, received ${response.status}`);
const required = (key: string) => { const v = process.env[key]; if (!v) throw new Error(`Missing configured ${key}`); return v; };

async function main() {
  const [computing, science, staff, scienceStaff] = await Promise.all([
    prisma.department.findUniqueOrThrow({ where: { code: 'COMP' } }), prisma.department.findUniqueOrThrow({ where: { code: 'SCI' } }),
    prisma.user.findUniqueOrThrow({ where: { email: 'staff@demo.com' } }), prisma.user.findUniqueOrThrow({ where: { email: 'science.staff@demo.com' } }),
  ]);
  const tag = randomUUID().replaceAll('-', '').slice(0, 12);
  const transferStaff = await prisma.user.create({ data: { id: `verify-staff-${tag}`, name: `Verification Transfer Staff ${tag}`, email: `verify-${tag}@invalid.test`, role: 'STAFF', departmentId: computing.id, passwordHash: 'verification-only-not-a-login-secret' } });
  const assets = await Promise.all([
    prisma.asset.create({ data: { assetCode: `TEST-${tag}-ADMIN`, name: 'Verification asset Admin', category: 'TEST', departmentId: computing.id } }),
    prisma.asset.create({ data: { assetCode: `TEST-${tag}-HOD`, name: 'Verification asset HOD', category: 'TEST', departmentId: computing.id } }),
    prisma.asset.create({ data: { assetCode: `TEST-${tag}-SCOPE`, name: 'Verification asset scope', category: 'TEST', departmentId: science.id } }),
    prisma.asset.create({ data: { assetCode: `TEST-${tag}-RACE`, name: 'Verification asset concurrency', category: 'TEST', departmentId: computing.id } }),
  ]);
  const server = createServer(createApp());
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('Unable to start verification server');
  const base = `http://127.0.0.1:${address.port}/api`;
  async function login(email: string, password: string) {
    const response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
    if (!response.ok) throw new Error(`Login failed for ${email}, status ${response.status}`);
    const cookie = response.headers.get('set-cookie'); if (!cookie) throw new Error('Login did not set session cookie');
    return cookie.split(';')[0];
  }
  const admin = await login('admin@demo.com', required('DEMO_ADMIN_PASSWORD'));
  const hod = await login('hod@demo.com', required('DEMO_HOD_PASSWORD'));
  const staffCookie = await login('staff@demo.com', required('DEMO_STAFF_PASSWORD'));
  async function request(cookie: string, path: string, method = 'GET', body?: unknown) {
    return fetch(`${base}${path}`, { method, headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  }
  const post = (cookie: string, action: string, assetId: string, departmentId: string, staffId: string | null) => request(cookie, `/allotments/${action}`, 'POST', { assetId, departmentId, staffId });
  try {
    let r = await post(admin, 'allot', assets[0].id, computing.id, staff.id); expectStatus(r, 201, 'Admin allotment');
    let history = await prisma.assetHistory.findMany({ where: { assetId: assets[0].id } }); verify('Admin allotment writes exactly one ALLOT history row', history.length === 1 && history[0].action === 'ALLOT');
    r = await post(admin, 'transfer', assets[0].id, computing.id, scienceStaff.id); expectStatus(r, 400, 'Admin transfer rejects mismatched staff department');
    r = await post(admin, 'transfer', assets[0].id, computing.id, transferStaff.id); expectStatus(r, 200, 'Admin transfer');
    history = await prisma.assetHistory.findMany({ where: { assetId: assets[0].id }, orderBy: { timestamp: 'asc' } }); verify('Admin transfer records previous and new holders exactly once', history.length === 2 && history[1].action === 'TRANSFER' && history[1].previousStaffId === staff.id && history[1].newStaffId === transferStaff.id);
    r = await post(admin, 'return', assets[0].id, computing.id, null); expectStatus(r, 200, 'Admin return');
    history = await prisma.assetHistory.findMany({ where: { assetId: assets[0].id } }); verify('Admin return writes exactly one RETURN history row', history.length === 3 && history.filter(h => h.action === 'RETURN').length === 1 && history[2].newStaffId === null);
    r = await post(admin, 'allot', assets[0].id, computing.id, staff.id); expectStatus(r, 201, 'Admin allotment after return');
    r = await post(admin, 'allot', assets[0].id, computing.id, staff.id); expectStatus(r, 409, 'Already-allotted asset rejected');
    r = await post(admin, 'allot', 'not-a-real-asset-id', computing.id, staff.id); expectStatus(r, 404, 'Invalid asset rejected');
    r = await post(admin, 'allot', assets[1].id, computing.id, 'not-a-real-user-id'); expectStatus(r, 400, 'Invalid staff rejected');
    r = await post(admin, 'allot', assets[1].id, computing.id, scienceStaff.id); expectStatus(r, 400, 'Cross-department staff rejected');

    r = await post(hod, 'allot', assets[1].id, computing.id, staff.id); expectStatus(r, 201, 'Department Head allotment within department');
    r = await post(hod, 'transfer', assets[1].id, computing.id, transferStaff.id); expectStatus(r, 200, 'Department Head transfer within department');
    r = await post(hod, 'return', assets[1].id, computing.id, null); expectStatus(r, 200, 'Department Head return within department');
    const hodHistory = await prisma.assetHistory.findMany({ where: { assetId: assets[1].id }, orderBy: { timestamp: 'asc' } });
    verify('Department Head successful operations each create one history row', hodHistory.length === 3 && hodHistory.map(h => h.action).join(',') === 'ALLOT,TRANSFER,RETURN');
    r = await post(hod, 'allot', assets[2].id, science.id, scienceStaff.id); expectStatus(r, 403, 'Department Head cannot allot another department asset');
    r = await request(hod, `/allotments?departmentId=${science.id}`); expectStatus(r, 403, 'Department Head cannot filter into another department');
    r = await request(hod, `/allotments/history?departmentId=${science.id}`); expectStatus(r, 403, 'Department Head cannot read another department history');

    for (const action of ['allot', 'transfer', 'return']) { r = await post(staffCookie, action, assets[3].id, computing.id, action === 'return' ? null : staff.id); expectStatus(r, 403, `Staff cannot ${action}`); }
    const race = await Promise.all([post(admin, 'allot', assets[3].id, computing.id, staff.id), post(admin, 'allot', assets[3].id, computing.id, staff.id)]);
    verify('Concurrent allotment allows exactly one success and rejects the other', race.filter(x => x.status === 201).length === 1 && race.filter(x => x.status === 409).length === 1, `statuses ${race.map(x => x.status).join(',')}`);
    const raceHistory = await prisma.assetHistory.findMany({ where: { assetId: assets[3].id } }); verify('Concurrent allotment creates exactly one history row', raceHistory.length === 1 && raceHistory[0].action === 'ALLOT');

    const ownList = await request(admin, `/allotments?assetId=${assets[0].id}&staffId=${staff.id}&departmentId=${computing.id}`); const ownListData = await ownList.json() as { data: Array<{ assetId: string }> };
    verify('Current allotment asset, staff and department filters combine', ownList.ok && ownListData.data.length === 1 && ownListData.data[0].assetId === assets[0].id);
    const ownHistory = await request(admin, `/allotments/history?assetId=${assets[0].id}&staffId=${staff.id}&departmentId=${computing.id}`); const ownHistoryData = await ownHistory.json() as { data: Array<{ assetId: string }> };
    verify('History asset, staff and department filters combine', ownHistory.ok && ownHistoryData.data.length === 3 && ownHistoryData.data.every(x => x.assetId === assets[0].id));
    const staffHistory = await request(staffCookie, '/allotments/history'); const staffHistoryData = await staffHistory.json() as { data: Array<{ previousStaffId: string | null; newStaffId: string | null }> };
    verify('Staff history is limited to events involving self', staffHistory.ok && staffHistoryData.data.every(x => x.previousStaffId === staff.id || x.newStaffId === staff.id));

    const permanentRow = history[0]; let immutableUpdateRejected = false; let immutableDeleteRejected = false;
    try { await prisma.$executeRaw`UPDATE "AssetHistory" SET "action" = 'TAMPER' WHERE "id" = ${permanentRow.id}`; } catch { immutableUpdateRejected = true; }
    try { await prisma.$executeRaw`DELETE FROM "AssetHistory" WHERE "id" = ${permanentRow.id}`; } catch { immutableDeleteRejected = true; }
    verify('Database rejects AssetHistory UPDATE', immutableUpdateRejected);
    verify('Database rejects AssetHistory DELETE', immutableDeleteRejected);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

main().then(() => {
  for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.name}${item.detail ? ` — ${item.detail}` : ''}`);
  console.log(`Completed ${results.length} database-backed checks; test assets retained to preserve immutable audit history.`);
}).catch(error => {
  for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.name}${item.detail ? ` — ${item.detail}` : ''}`);
  console.error(error instanceof Error ? error.message : 'Verification failed'); process.exitCode = 1;
}).finally(async () => { await prisma.$disconnect(); });
