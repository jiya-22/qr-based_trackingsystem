'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

type Option = { id: string; name: string; assetCode?: string; departmentId?: string; status?: string };
type RecordItem = { id: string; assignedAt?: string; timestamp?: string; action?: string; asset: Option; department?: Option; staff?: Option | null; previousDepartment?: Option | null; newDepartment?: Option | null; previousStaff?: Option | null; newStaff?: Option | null; performedBy?: Option };
type Lookups = { departments: Option[]; staff: Option[]; assets: Option[] };
const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export default function AllotmentsPage() {
  const [lookups, setLookups] = useState<Lookups>({ departments: [], staff: [], assets: [] });
  const [allotments, setAllotments] = useState<RecordItem[]>([]); const [history, setHistory] = useState<RecordItem[]>([]);
  const [departmentId, setDepartment] = useState(''); const [staffId, setStaff] = useState(''); const [assetId, setAsset] = useState('');
  const [assignedAt, setAssignedAt] = useState(new Date().toISOString().slice(0, 16)); const [filters, setFilters] = useState({ departmentId: '', staffId: '', assetId: '' });
  const [notice, setNotice] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const filteredStaff = useMemo(() => lookups.staff.filter(person => !departmentId || person.departmentId === departmentId), [lookups.staff, departmentId]);
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const reload = useCallback(async () => {
    const [lookupRes, allotRes, historyRes] = await Promise.all([fetch(`${API}/allotments/lookups`, { credentials: 'include' }), fetch(`${API}/allotments?${params}`, { credentials: 'include' }), fetch(`${API}/allotments/history?${params}`, { credentials: 'include' })]);
    if ([lookupRes, allotRes, historyRes].some(response => response.status === 401)) throw new Error('Please sign in to manage asset allotments.');
    if (!lookupRes.ok || !allotRes.ok || !historyRes.ok) throw new Error('Could not load allotment data. Check your access and try again.');
    setLookups(await lookupRes.json()); setAllotments((await allotRes.json()).data); setHistory((await historyRes.json()).data);
  }, [filters]);
  useEffect(() => { reload().catch(e => setError(e.message)); }, [reload]);
  async function submit(action: 'allot' | 'transfer' | 'return') {
    setBusy(true); setError(''); setNotice('');
    try {
      const res = await fetch(`${API}/allotments/${action}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ assetId, departmentId, staffId: action === 'return' ? null : staffId, assignedAt: new Date(assignedAt).toISOString() }) });
      const body = await res.json(); if (!res.ok) throw new Error(body.error?.message ?? body.message ?? 'Could not save assignment.');
      setNotice(action === 'return' ? 'Asset returned to department store.' : action === 'allot' ? 'Asset allotted successfully.' : 'Asset transferred successfully.');
      await reload();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save assignment.'); } finally { setBusy(false); }
  }
  const controls = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800';
  return <main className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900 md:px-10"><div className="mx-auto max-w-6xl">
    <Link className="text-sm text-blue-700" href="/">← Workspace</Link><div className="mb-7 mt-3"><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">Asset operations</p><h1 className="mt-2 text-3xl font-semibold">Allotment &amp; transfer</h1><p className="mt-2 text-slate-600">Assign custody, transfer between teams, and keep an auditable record.</p></div>
    {notice && <div role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}{error && <div role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="text-lg font-semibold">New assignment or transfer</h2><p className="mb-5 mt-1 text-sm text-slate-500">For a return, select the asset and department, then choose Return to store.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><label className="text-sm font-medium">Asset<select className={`${controls} mt-1`} value={assetId} onChange={e => setAsset(e.target.value)}><option value="">Select asset</option>{lookups.assets.map(a => <option key={a.id} value={a.id}>{a.assetCode} · {a.name}</option>)}</select></label>
      <label className="text-sm font-medium">Department<select className={`${controls} mt-1`} value={departmentId} onChange={e => { setDepartment(e.target.value); setStaff(''); }}><option value="">Select department</option>{lookups.departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label className="text-sm font-medium">Staff member<select className={`${controls} mt-1`} value={staffId} onChange={e => setStaff(e.target.value)}><option value="">Select staff</option>{filteredStaff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="text-sm font-medium">Assignment date<input className={`${controls} mt-1`} type="datetime-local" value={assignedAt} onChange={e => setAssignedAt(e.target.value)} /></label></div>
      <div className="mt-5 flex flex-wrap gap-3"><button disabled={busy || !assetId || !departmentId || !staffId} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" onClick={() => submit('allot')}>Allot asset</button><button disabled={busy || !assetId || !departmentId || !staffId} className="rounded-lg border border-blue-700 px-4 py-2.5 text-sm font-semibold text-blue-800 disabled:opacity-50" onClick={() => submit('transfer')}>Transfer asset</button><button disabled={busy || !assetId || !departmentId} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold disabled:opacity-50" onClick={() => submit('return')}>Return to store</button></div>
    </section>
    <section className="mt-7 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-lg font-semibold">Current allotments</h2><p className="mt-1 text-sm text-slate-500">Assets with an active staff custodian.</p></div><div className="grid gap-2 sm:grid-cols-3">{(['departmentId','staffId','assetId'] as const).map((key, i) => <select key={key} aria-label={['Filter department','Filter staff','Filter asset'][i]} className={controls} value={filters[key]} onChange={e => setFilters({ ...filters, [key]: e.target.value })}><option value="">All {['departments','staff','assets'][i]}</option>{lookups[['departments','staff','assets'][i] as keyof Lookups].map(o => <option key={o.id} value={o.id}>{o.assetCode ? `${o.assetCode} · ` : ''}{o.name}</option>)}</select>)}</div></div>
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="border-b text-xs uppercase text-slate-500"><tr>{['Asset','Department','Staff member','Assigned date'].map(x => <th className="px-3 py-3" key={x}>{x}</th>)}</tr></thead><tbody>{allotments.map(r => <tr className="border-b last:border-0" key={r.id}><td className="px-3 py-3"><b>{r.asset.assetCode}</b><div className="text-slate-500">{r.asset.name}</div></td><td className="px-3 py-3">{r.department?.name}</td><td className="px-3 py-3">{r.staff?.name ?? 'Store'}</td><td className="px-3 py-3">{r.assignedAt ? new Date(r.assignedAt).toLocaleDateString() : '—'}</td></tr>)}{!allotments.length && <tr><td className="px-3 py-5 text-slate-500" colSpan={4}>No active allotments found.</td></tr>}</tbody></table></div>
    </section>
    <section className="mt-7 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="text-lg font-semibold">Asset history</h2><p className="mb-5 mt-1 text-sm text-slate-500">Permanent timeline of allotments, transfers and returns.</p><ol className="space-y-4">{history.map(item => <li key={item.id} className="relative border-l-2 border-blue-100 pb-1 pl-5"><span className="absolute -left-[5px] top-1 size-2 rounded-full bg-blue-600"/><div className="flex flex-wrap items-center justify-between gap-2"><b>{item.action}</b><time className="text-xs text-slate-500">{item.timestamp ? new Date(item.timestamp).toLocaleString() : ''}</time></div><p className="mt-1 text-sm text-slate-700">{item.asset.assetCode} · {item.asset.name}: {item.previousStaff?.name ?? 'Store'} ({item.previousDepartment?.name ?? '—'}) → {item.newStaff?.name ?? 'Store'} ({item.newDepartment?.name ?? '—'})</p><p className="mt-1 text-xs text-slate-500">Performed by {item.performedBy?.name ?? '—'}</p></li>)}{!history.length && <li className="text-sm text-slate-500">No history records for these filters.</li>}</ol></section>
  </div></main>;
}
