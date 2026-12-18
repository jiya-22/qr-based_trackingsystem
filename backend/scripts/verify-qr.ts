import 'dotenv/config';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const passed: string[] = [];
const pass = (message: string) => passed.push(message);
const env = (key: string) => { const value = process.env[key]; assert(value, `Missing configured ${key}`); return value; };

async function main() {
  const demoAsset = await prisma.asset.findUniqueOrThrow({ where: { assetCode: 'SCI-MIC-001' }, select: { id: true, assetCode: true, name: true, category: true, room: true, status: true, departmentId: true } });
  const computingHead = await prisma.user.findUniqueOrThrow({ where: { email: 'hod@demo.com' }, select: { departmentId: true } });
  const staff = await prisma.user.findUniqueOrThrow({ where: { email: 'staff@demo.com' }, select: { id: true } });
  const activeStaffAssets = await prisma.allotment.findMany({ where: { staffId: staff.id, returnedAt: null }, select: { assetId: true } });
  const expectedPublic = ['assetCode', 'category', 'department', 'name', 'room', 'status'].sort();
  const appServer = createServer(createApp());
  await new Promise<void>(resolve => appServer.listen(0, '127.0.0.1', resolve));
  const address = appServer.address(); assert(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/api`;
  async function login(email: string, password: string) {
    const response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
    assert.equal(response.status, 200, `Demo login failed for ${email}`);
    const cookie = response.headers.get('set-cookie')?.split(';')[0]; assert(cookie); return cookie;
  }
  const admin = await login('admin@demo.com', env('DEMO_ADMIN_PASSWORD'));
  const hod = await login('hod@demo.com', env('DEMO_HOD_PASSWORD'));
  const staffCookie = await login('staff@demo.com', env('DEMO_STAFF_PASSWORD'));
  async function call(cookie: string | undefined, path: string) {
    return fetch(`${base}${path}`, { headers: cookie ? { cookie } : {}, cache: 'no-store' });
  }
  try {
    let response = await call(admin, '/assets/qr-labels'); assert.equal(response.status, 200);
    const adminLabels = (await response.json() as { labels: Array<{ assetCode: string; name: string; url: string; image: string }> }).labels;
    assert(adminLabels.length > 0);
    const allAssetCodes = await prisma.asset.findMany({ select: { assetCode: true } });
    assert.deepEqual(adminLabels.map(item => item.assetCode).sort(), allAssetCodes.map(item => item.assetCode).sort());
    const label = adminLabels.find(item => item.assetCode === demoAsset.assetCode); assert(label, 'Seeded asset not in admin printable sheet');
    const labelUrl = new URL(label.url);
    assert.equal(labelUrl.pathname, `/scan/${demoAsset.assetCode}`);
    assert.equal(decodeURIComponent(labelUrl.pathname.split('/').at(-1)!), demoAsset.assetCode);
    assert(label.image.startsWith('data:image/png;base64,'));
    pass('Admin QR label sheet includes seeded asset and matching QR URL/PNG data URI');
    const latestRef = await prisma.asset.findUniqueOrThrow({ where: { id: demoAsset.id }, select: { qrCodeRef: true } });
    assert.equal(latestRef.qrCodeRef, label.url);
    const references = adminLabels.map(item => item.url); assert.equal(new Set(references).size, references.length);
    const referenceCount = await prisma.asset.count({ where: { qrCodeRef: { in: references } } }); assert.equal(referenceCount, references.length);
    pass('Persisted QR references are unique across generated assets');

    response = await call(admin, `/assets/${demoAsset.id}/qr.png`);
    assert.equal(response.status, 200); assert.match(response.headers.get('content-type') ?? '', /image\/png/);
    const png = new Uint8Array(await response.arrayBuffer());
    assert.deepEqual(Array.from(png.slice(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.match(response.headers.get('content-disposition') ?? '', new RegExp(demoAsset.assetCode));
    pass('Seeded asset QR PNG downloads with PNG signature and asset filename');

    response = await call(hod, '/assets/qr-labels'); assert.equal(response.status, 200);
    const headLabels = (await response.json() as { labels: Array<{ assetCode: string }> }).labels;
    const permittedHeadAssetIds = await prisma.asset.findMany({ where: { departmentId: computingHead.departmentId }, select: { assetCode: true } });
    assert.deepEqual(headLabels.map(item => item.assetCode).sort(), permittedHeadAssetIds.map(item => item.assetCode).sort());
    assert(!headLabels.some(item => item.assetCode === demoAsset.assetCode));
    response = await call(hod, `/assets/${demoAsset.id}/qr.png`); assert.equal(response.status, 404);
    pass('Department Head printable labels and PNG download are scoped to own department');

    response = await call(staffCookie, '/assets/qr-labels'); assert.equal(response.status, 200);
    const staffLabels = (await response.json() as { labels: Array<{ assetCode: string }> }).labels;
    const staffAssets = await prisma.asset.findMany({ where: { id: { in: activeStaffAssets.map(row => row.assetId) } }, select: { assetCode: true } });
    assert.deepEqual(staffLabels.map(item => item.assetCode).sort(), staffAssets.map(item => item.assetCode).sort());
    if (staffAssets.length) { response = await call(staffCookie, `/assets/${activeStaffAssets[0].assetId}/qr.png`); assert.equal(response.status, 200); }
    response = await call(staffCookie, `/assets/${demoAsset.id}/qr.png`); assert.equal(response.status, 404);
    pass('Staff printable labels and PNG downloads include only active personal allotments');

    response = await call(undefined, `/public/assets/${demoAsset.assetCode}`);
    if (response.status === 200) {
      const body = await response.json() as { asset: Record<string, unknown> };
      assert.deepEqual(Object.keys(body.asset).sort(), expectedPublic);
      assert.equal(body.asset.assetCode, demoAsset.assetCode); assert.equal(body.asset.name, demoAsset.name);
      assert.equal(body.asset.category, demoAsset.category); assert.equal(body.asset.room, demoAsset.room);
      pass('Seeded asset public QR lookup returns correct asset and only approved fields');
    } else { assert.equal(response.status, 200, 'Seeded asset QR reference should be valid'); }
    response = await call(undefined, '/public/assets/not_a_qr_code'); assert.equal(response.status, 400);
    const missingCode = 'AST-2099-99999999';
    assert.equal(await prisma.asset.count({ where: { assetCode: missingCode } }), 0);
    response = await call(undefined, `/public/assets/${missingCode}`); assert.equal(response.status, 404);
    pass('Malformed public QR rejected and syntactically valid nonexistent QR returns 404');

    const authChecks: Array<[string, string, number]> = [
      ['admin', `/assets/${demoAsset.id}`, 200], ['head own', `/assets/${(await prisma.asset.findFirstOrThrow({ where: { departmentId: computingHead.departmentId }, select: { id: true } })).id}`, 200],
      ['head outside', `/assets/${demoAsset.id}`, 404],
      ['staff own', `/assets/${activeStaffAssets[0]?.assetId ?? demoAsset.id}`, activeStaffAssets.length ? 200 : 404],
      ['staff outside', `/assets/${demoAsset.id}`, 404],
    ];
    for (const [name, path, status] of authChecks) {
      const cookie = name.startsWith('admin') ? admin : name.startsWith('head') ? hod : staffCookie;
      response = await call(cookie, path); assert.equal(response.status, status, `${name} scope`);
    }
    for (const path of ['/assets', `/assets/${demoAsset.id}`, '/assets/qr-labels']) { response = await call(undefined, path); assert.equal(response.status, 401); }
    pass('Admin, Department Head, Staff, and unauthenticated asset access scopes enforced');
  } finally {
    appServer.closeAllConnections(); await new Promise<void>(resolve => appServer.close(() => resolve()));
    await prisma.$disconnect();
  }
  console.log(passed.map(item => `PASS ${item}`).join('\n'));
}

main().catch(error => { console.error(error instanceof Error ? error.message : 'QR verification failed'); process.exitCode = 1; });
