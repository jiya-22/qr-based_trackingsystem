'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { WorkspaceShell } from '@/components/workspace-shell';
import { apiRequest } from '@/lib/api';

type Option = { id: string; name: string; assetCode?: string; departmentId?: string | null; status?: string };
type AllotmentItem = { id: string; assignedAt: string; asset: Option; department: Option | null; staff: Option | null };
type HistoryItem = {
  id: string; timestamp: string; action: string; asset: Option;
  previousDepartment?: Option | null; newDepartment?: Option | null;
  previousStaff?: Option | null; newStaff?: Option | null; performedBy?: Option | null;
};
type Lookups = { departments: Option[]; staff: Option[]; assets: Option[] };
type Filters = { departmentId: string; staffId: string; assetId: string };
type Action = 'allot' | 'transfer' | 'return';

const statusText: Record<string, string> = { AVAILABLE: 'Available', ALLOTTED: 'Allotted', MAINTENANCE: 'Maintenance', RETIRED: 'Retired' };
const actionText: Record<string, string> = { ALLOT: 'Allotment', TRANSFER: 'Transfer', RETURN: 'Return to store' };

function localDateTimeValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function AllotmentsContent() {
  const [lookups, setLookups] = useState<Lookups>({ departments: [], staff: [], assets: [] });
  const [allotments, setAllotments] = useState<AllotmentItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [departmentId, setDepartment] = useState('');
  const [staffId, setStaff] = useState('');
  const [assetId, setAsset] = useState('');
  const [assignedAt, setAssignedAt] = useState(localDateTimeValue);
  const [filters, setFilters] = useState<Filters>({ departmentId: '', staffId: '', assetId: '' });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [prefillDone, setPrefillDone] = useState(false);

  const filteredStaff = useMemo(() => lookups.staff.filter(person => !departmentId || person.departmentId === departmentId), [lookups.staff, departmentId]);
  const selectedAsset = lookups.assets.find(asset => asset.id === assetId);
  const departmentName = (id: string | null | undefined) => lookups.departments.find(department => department.id === id)?.name ?? 'Unknown department';

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
      const query = params.toString();
      const [lookupData, allotmentData, historyData] = await Promise.all([
        apiRequest<Lookups>('/allotments/lookups'),
        apiRequest<{ data: AllotmentItem[] }>(`/allotments${query ? `?${query}` : ''}`),
        apiRequest<{ data: HistoryItem[] }>(`/allotments/history${query ? `?${query}` : ''}`),
      ]);
      setLookups({ departments: lookupData.departments, staff: lookupData.staff, assets: lookupData.assets });
      setAllotments(allotmentData.data);
      setHistory(historyData.data);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { reload().catch(reason => setError(reason instanceof Error ? reason.message : 'Could not load allotment data. Check your access and try again.')); }, [reload]);

  useEffect(() => {
    if (prefillDone || loading) return;
    const queryAsset = new URLSearchParams(window.location.search).get('assetId');
    const match = queryAsset ? lookups.assets.find(asset => asset.id === queryAsset) : undefined;
    if (match) {
      setAsset(match.id);
      if (match.departmentId) setDepartment(match.departmentId);
    }
    setPrefillDone(true);
  }, [loading, lookups.assets, prefillDone]);

  async function submit(action: Action) {
    setError('');
    setNotice('');
    if (!assetId || !departmentId) {
      setError('Select an asset and department first.');
      return;
    }
    if (action !== 'return' && !staffId) {
      setError('Select a staff member for this action.');
      return;
    }
    if (assignedAt && Number.isNaN(new Date(assignedAt).getTime())) {
      setError('Enter a valid assignment date.');
      return;
    }
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        assetId, departmentId,
        staffId: action === 'return' ? null : staffId,
        ...(assignedAt ? { assignedAt: new Date(assignedAt).toISOString() } : {}),
      };
      await apiRequest<{ asset: unknown }>(`/allotments/${action}`, { method: 'POST', body: JSON.stringify(body) });
      setNotice(action === 'return' ? 'Asset returned to department store.' : action === 'allot' ? 'Asset allotted successfully.' : 'Asset transferred successfully.');
      setStaff('');
      await reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save assignment.');
    } finally {
      setBusy(false);
    }
  }

  const controls = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500 disabled:bg-slate-100';
  const actionDisabled = busy || loading || !assetId || !departmentId;

  return <main className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-10">
    <div className="mb-7"><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">Asset operations</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#101d35]">Allotment &amp; transfer</h1><p className="mt-2 text-sm text-slate-600">Assign custody, transfer between teams, and keep an auditable record.</p></div>
    {notice && <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
    {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">New assignment or transfer</h2><p className="mb-5 mt-1 text-sm text-slate-500">Choose the asset and action. For a return, select the asset and department, then choose Return to store.</p></div><button type="button" onClick={() => void reload().catch(reason => setError(reason instanceof Error ? reason.message : 'Could not refresh allotment data.'))} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"><RefreshCw size={15} className={loading ? 'animate-spin' : ''}/>Refresh</button></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-medium">Asset<select className={`${controls} mt-1`} value={assetId} onChange={event => setAsset(event.target.value)} disabled={loading}><option value="">Select asset</option>{lookups.assets.map(asset => <option key={asset.id} value={asset.id}>{asset.assetCode} · {asset.name} ({statusText[asset.status ?? ''] ?? asset.status})</option>)}</select></label>
        <label className="text-sm font-medium">Department<select className={`${controls} mt-1`} value={departmentId} onChange={event => { setDepartment(event.target.value); setStaff(''); }} disabled={loading}><option value="">Select department</option>{lookups.departments.map(department => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
        <label className="text-sm font-medium">Staff member<select className={`${controls} mt-1`} value={staffId} onChange={event => setStaff(event.target.value)} disabled={loading || !departmentId}><option value="">{departmentId ? 'Select staff' : 'Select a department first'}</option>{filteredStaff.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
        <label className="text-sm font-medium">Assignment date<input className={`${controls} mt-1`} type="datetime-local" value={assignedAt} onChange={event => setAssignedAt(event.target.value)} /></label>
      </div>
      {selectedAsset && <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">Selected asset is currently <b>{statusText[selectedAsset.status ?? ''] ?? selectedAsset.status}</b> in <b>{departmentName(selectedAsset.departmentId)}</b>. {selectedAsset.status === 'ALLOTTED' ? 'Use Transfer or Return to change an active allotment.' : 'Use Allot asset to assign custody.'}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" disabled={actionDisabled || busy || !staffId} onClick={() => void submit('allot')} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Allot asset'}</button>
        <button type="button" disabled={actionDisabled || busy || !staffId} onClick={() => void submit('transfer')} className="rounded-lg border border-blue-700 px-4 py-2.5 text-sm font-semibold text-blue-800 disabled:opacity-50">{busy ? 'Saving…' : 'Transfer asset'}</button>
        <button type="button" disabled={actionDisabled || busy} onClick={() => void submit('return')} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold disabled:opacity-50">{busy ? 'Saving…' : 'Return to store'}</button>
      </div>
    </section>

    <section className="mt-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h2 className="text-lg font-semibold">Current allotments</h2><p className="mt-1 text-sm text-slate-500">Assets with an active staff custodian. Filter the table and history timeline together.</p></div>
        <div className="grid gap-2 sm:grid-cols-3">
          <select aria-label="Filter department" className={controls} value={filters.departmentId} onChange={event => setFilters({ ...filters, departmentId: event.target.value })}><option value="">All departments</option>{lookups.departments.map(department => <option key={department.id} value={department.id}>{department.name}</option>)}</select>
          <select aria-label="Filter staff" className={controls} value={filters.staffId} onChange={event => setFilters({ ...filters, staffId: event.target.value })}><option value="">All staff</option>{lookups.staff.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
          <select aria-label="Filter asset" className={controls} value={filters.assetId} onChange={event => setFilters({ ...filters, assetId: event.target.value })}><option value="">All assets</option>{lookups.assets.map(asset => <option key={asset.id} value={asset.id}>{asset.assetCode} · {asset.name}</option>)}</select>
        </div>
      </div>
      {loading ? <p role="status" className="py-10 text-center text-sm text-slate-500">Loading current allotments…</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="border-b text-xs uppercase text-slate-500"><tr>{['Asset', 'Department', 'Staff member', 'Assigned date'].map(label => <th className="px-3 py-3" key={label}>{label}</th>)}</tr></thead><tbody>{allotments.map(item => <tr className="border-b last:border-0" key={item.id}><td className="px-3 py-3"><b>{item.asset.assetCode}</b><div className="text-slate-500">{item.asset.name}</div></td><td className="px-3 py-3">{item.department?.name ?? '—'}</td><td className="px-3 py-3">{item.staff?.name ?? 'Store'}</td><td className="px-3 py-3">{new Date(item.assignedAt).toLocaleDateString()}</td></tr>)}{!allotments.length && <tr><td className="px-3 py-6 text-center text-slate-500" colSpan={4}>No active allotments found for these filters.</td></tr>}</tbody></table></div>}
    </section>

    <section className="mt-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
      <h2 className="text-lg font-semibold">Asset history</h2><p className="mb-5 mt-1 text-sm text-slate-500">Permanent timeline of allotments, transfers and returns.</p>
      {loading ? <p role="status" className="py-8 text-center text-sm text-slate-500">Loading asset history…</p> : <ol className="space-y-4">{history.map(item => <li key={item.id} className="relative border-l-2 border-blue-100 pb-1 pl-5"><span className="absolute -left-[5px] top-1 size-2 rounded-full bg-blue-600"/><div className="flex flex-wrap items-center justify-between gap-2"><b>{actionText[item.action] ?? item.action}</b><time className="text-xs text-slate-500" dateTime={item.timestamp}>{new Date(item.timestamp).toLocaleString()}</time></div><p className="mt-1 text-sm text-slate-700">{item.asset.assetCode} · {item.asset.name}: {item.previousStaff?.name ?? 'Store'} ({item.previousDepartment?.name ?? '—'}) → {item.newStaff?.name ?? 'Store'} ({item.newDepartment?.name ?? '—'})</p><p className="mt-1 text-xs text-slate-500">Performed by {item.performedBy?.name ?? '—'}</p></li>)}{!history.length && <li className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No history records for these filters.</li>}</ol>}
    </section>
  </main>;
}

export default function AllotmentsPage() {
  return <WorkspaceShell allowedRoles={['ADMIN', 'DEPARTMENT_HEAD']}><AllotmentsContent /></WorkspaceShell>;
}
