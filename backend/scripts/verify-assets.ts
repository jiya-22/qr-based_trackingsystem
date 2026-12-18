import 'dotenv/config';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();
const server = app.listen(0);
const address = server.address();
assert(address && typeof address !== 'string');
const base = `http://127.0.0.1:${address.port}`;
const passwords = {
  admin: process.env.DEMO_ADMIN_PASSWORD!, hod: process.env.DEMO_HOD_PASSWORD!, staff: process.env.DEMO_STAFF_PASSWORD!,
};
assert(passwords.admin && passwords.hod && passwords.staff, 'Demo password environment variables must be configured.');
const report: string[] = [];

async function session(email: string, password: string) {
  const response = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  assert.equal(response.status, 200, `login failed for ${email}`);
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  assert(cookie);
  return { cookie };
}
async function call(auth: {cookie: string} | undefined, method: string, path: string, body?: unknown) {
  return fetch(`${base}${path}`, { method, headers: { ...(auth ? { cookie: auth.cookie } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
}
const payload = (name: string, departmentId?: string) => ({ name, category: 'Verification', purchaseDate: '2026-02-10', cost: 12.5, ...(departmentId ? { departmentId } : {}) });
async function main() {
const scienceDepartment = await prisma.department.findUniqueOrThrow({where:{code:'SCI'}});
const computingDepartment = await prisma.department.findUniqueOrThrow({where:{code:'COMP'}});
await prisma.asset.findFirst({select:{qrCodeRef:true}}); // fails if the migrated database lacks the column
const headRecord = await prisma.user.findUniqueOrThrow({where:{email:'hod@demo.com'},select:{departmentId:true,role:true}});
if (!headRecord.departmentId || headRecord.role !== 'DEPARTMENT_HEAD') throw new Error(`Demo Head account is not correctly configured (role=${headRecord.role}, department assigned=${!!headRecord.departmentId}).`);
const admin = await session('admin@demo.com', passwords.admin);
const hod = await session('hod@demo.com', passwords.hod);
const staff = await session('staff@demo.com', passwords.staff);
const headMe = await call(hod, 'GET', '/api/auth/me');
const headSession = await headMe.json() as {user:{role:string;departmentId:string|null}};
if (headSession.user.role !== 'DEPARTMENT_HEAD' || !headSession.user.departmentId) throw new Error(`Head session scope mismatch (role=${headSession.user.role}, department assigned=${!!headSession.user.departmentId}).`);
const ids: string[] = [];
try {
  let response = await call(undefined, 'GET', '/api/assets');
  assert.equal(response.status, 401); report.push('Unauthenticated requests rejected');

  response = await call(admin, 'POST', '/api/assets', payload('verify-admin-create', scienceDepartment.id));
  if (response.status !== 201) throw new Error(`admin create failed: ${JSON.stringify(await response.json())}`); let json = await response.json() as {asset: {id:string; assetCode:string}};
  const adminId = json.asset.id; ids.push(adminId); assert.match(json.asset.assetCode, /^AST-\d{4}-\d{4,}$/);
  response = await call(admin, 'GET', '/api/assets?search=verify-admin-create'); assert.equal(response.status, 200); json = await response.json() as never; report.push('Admin create and filtered list');
  response = await call(admin, 'PUT', `/api/assets/${adminId}`, { name: 'verify-admin-edited' }); assert.equal(response.status, 200); report.push('Admin edit');

  response = await call(hod, 'POST', '/api/assets', payload('verify-hod-owned'));
  if (response.status !== 201) throw new Error(`head create failed: ${JSON.stringify(await response.json())}`); json = await response.json() as {asset: {id:string}}; const hodId = json.asset.id; ids.push(hodId);
  response = await call(hod, 'GET', `/api/assets/${adminId}`); assert.equal(response.status, 404);
  response = await call(hod, 'PUT', `/api/assets/${adminId}`, { name: 'unauthorized' }); assert.equal(response.status, 404);
  response = await call(hod, 'POST', '/api/assets', payload('verify-hod-forged-dept', scienceDepartment.id)); assert.equal(response.status, 201);
  json = await response.json() as {asset: {id:string; departmentId:string}}; ids.push(json.asset.id); assert.equal(json.asset.departmentId, computingDepartment.id); report.push('Department Head confined to own department, ignores supplied department');

  response = await call(staff, 'GET', '/api/assets'); assert.equal(response.status, 200);
  const staffList = await response.json() as {data: Array<{assetCode:string}>};
  assert(staffList.data.length > 0 && staffList.data.every(a => ['COMP-PC-014','COMP-LTP-022'].includes(a.assetCode)));
  response = await call(staff, 'POST', '/api/assets', payload('verify-staff-denied')); assert.equal(response.status, 403);
  response = await call(staff, 'PUT', `/api/assets/${staffList.data[0] ? 'demo-asset-4' : 'missing'}`, {name:'x'}); assert.equal(response.status, 403); report.push('Staff sees active allotments only and cannot write');

  response = await call(admin, 'POST', '/api/assets', {...payload('bad-cost', scienceDepartment.id), cost:-1}); assert.equal(response.status, 400);
  response = await call(admin, 'POST', '/api/assets', {...payload('bad-date', scienceDepartment.id), purchaseDate:'not-a-date'}); assert.equal(response.status, 400); report.push('Invalid cost and date rejected');
  response = await call(admin, 'POST', '/api/assets', {...payload('verify-client-code-rejected', scienceDepartment.id), assetCode:'AST-2026-0001'}); assert.equal(response.status, 400);
  response = await call(admin, 'POST', '/api/assets', {...payload('verify-bad-status', scienceDepartment.id), status:'INVALID'}); assert.equal(response.status, 400); report.push('Client-supplied codes and invalid statuses rejected');

  const concurrent = await Promise.all(Array.from({length:8}, (_,i)=>call(admin, 'POST', '/api/assets', payload(`verify-concurrent-${i}`, scienceDepartment.id))));
  const created = await Promise.all(concurrent.map(async r => { assert.equal(r.status, 201); return (await r.json() as {asset:{id:string;assetCode:string}}).asset; }));
  ids.push(...created.map(a=>a.id)); assert.equal(new Set(created.map(a=>a.assetCode)).size, created.length); report.push('Concurrent code generation produces unique codes');
  let duplicateRejected = false;
  try { await prisma.asset.create({data:{assetCode:created[0].assetCode,name:'verify-duplicate-code',category:'Verification',departmentId:scienceDepartment.id}}); }
  catch (error) { duplicateRejected = error instanceof Error && 'code' in error && error.code === 'P2002'; }
  assert(duplicateRejected); report.push('Database unique constraint rejects duplicate asset codes');

  response = await call(admin, 'DELETE', '/api/assets/demo-asset-1'); assert.equal(response.status, 409);
  response = await call(admin, 'DELETE', '/api/assets/demo-asset-4'); assert.equal(response.status, 409); report.push('Deletion blocked for history and allotment records');
  for (const id of ids) { const deleted = await call(admin, 'DELETE', `/api/assets/${id}`); assert.equal(deleted.status, 204); }
  report.push('Admin deletion of unreferenced assets');
} finally {
  await prisma.asset.deleteMany({where:{name:{startsWith:'verify-'}}});
  for (const id of ids) await prisma.asset.deleteMany({where:{id}});
  server.closeAllConnections(); server.close(); await prisma.$disconnect(); passwords.admin = passwords.hod = passwords.staff = '';
}
console.log(JSON.stringify({passed:report}));
}

main().catch(error => { console.error(error instanceof Error ? error.message : 'Asset verification failed.'); process.exitCode = 1; });
