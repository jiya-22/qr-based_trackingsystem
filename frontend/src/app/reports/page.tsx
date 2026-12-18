'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { WorkspaceShell } from '@/components/workspace-shell';
import { apiRequest, downloadApiFile, type AssetStatus, type SessionUser } from '@/lib/api';

const statuses: AssetStatus[] = ['AVAILABLE', 'ALLOTTED', 'MAINTENANCE', 'RETIRED'];
type DepartmentRow = { departmentId: string | null; department: string; total: number; statuses: Record<AssetStatus, number> };
type Report = {
  summary: { totalAssets: number; underRepair: number; statusCounts: Record<AssetStatus, number> };
  departments: DepartmentRow[];
  underRepairAssets: Array<{ assetCode: string; name: string; category: string; department: string; room: string | null; status: AssetStatus }>;
};
type Department = { id: string; name: string };

const colors: Record<AssetStatus, string> = { AVAILABLE: '#16a34a', ALLOTTED: '#2563eb', MAINTENANCE: '#d97706', RETIRED: '#64748b' };
const controls = 'rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 disabled:bg-slate-50';

function ReportsContent() {
  const [report, setReport] = useState<Report | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exportNotice, setExportNotice] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<{ user: SessionUser }>('/auth/me')
      .then(async ({ user: currentUser }) => {
        if (!active) return;
        setUser(currentUser);
        if (currentUser.role === 'ADMIN') {
          const lookups = await apiRequest<{ departments: Department[] }>('/allotments/lookups');
          if (active) setDepartments(lookups.departments);
        }
      })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to verify your account.'); });
    return () => { active = false; };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams();
      if (departmentId) query.set('departmentId', departmentId);
      if (status) query.set('status', status);
      const data = await apiRequest<Report>(`/reports${query.size ? `?${query.toString()}` : ''}`);
      setReport(data);
    } catch (reason) {
      setReport(null);
      setError(reason instanceof Error ? reason.message : 'Could not load reports.');
    } finally {
      setLoading(false);
    }
  }, [departmentId, status]);

  useEffect(() => { void load(); }, [load]);

  async function downloadCsv() {
    setExporting(true);
    setExportError('');
    setExportNotice('');
    try {
      const query = new URLSearchParams();
      if (departmentId) query.set('departmentId', departmentId);
      if (status) query.set('status', status);
      await downloadApiFile(`/reports/export.csv${query.size ? `?${query.toString()}` : ''}`, 'asset-report.csv');
      setExportNotice('CSV download started.');
    } catch (reason) {
      setExportError(reason instanceof Error ? reason.message : 'CSV download failed.');
    } finally {
      setExporting(false);
    }
  }

  const maxDepartment = Math.max(1, ...(report?.departments.map(department => department.total) ?? [0]));
  const maxStatus = Math.max(1, ...(report ? statuses.map(item => report.summary.statusCounts[item]) : [0]));

  return <main className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-10">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-blue-700">Inventory insights</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#101d35]">Reports &amp; analytics</h1><p className="mt-2 text-sm text-slate-500">Asset distribution and maintenance overview{user?.role === 'DEPARTMENT_HEAD' ? ' · Your department' : user?.role === 'STAFF' ? ' · Your assigned assets' : ''}</p></div>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => void load()} disabled={loading} className={`${controls} inline-flex items-center gap-2`}><RefreshCw size={16} className={loading ? 'animate-spin' : ''}/>Refresh</button><button type="button" disabled={!report || loading || exporting} onClick={() => void downloadCsv()} className="inline-flex items-center gap-2 rounded-lg bg-[#1d3557] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Download size={16}/>{exporting ? 'Preparing…' : 'Export CSV'}</button></div>
    </div>
    <div className="mt-6 flex flex-wrap gap-3">
      {user?.role === 'ADMIN' && <label className="text-xs font-medium text-slate-600">Department<select aria-label="Filter department" className={`${controls} ml-2`} value={departmentId} onChange={event => setDepartmentId(event.target.value)}><option value="">All departments</option>{departments.map(department => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>}
      <label className="text-xs font-medium text-slate-600">Status<select aria-label="Filter status" className={`${controls} ml-2`} value={status} onChange={event => setStatus(event.target.value)}><option value="">All statuses</option>{statuses.map(item => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}</select></label>
    </div>
    {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><p>{error}</p><button type="button" onClick={() => void load()} className="mt-2 font-semibold underline">Try again</button></div>}
    {exportError && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><p>{exportError}</p></div>}
    {exportNotice && <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{exportNotice}</div>}
    {loading ? <div role="status" className="py-16 text-center text-sm text-slate-500">Loading report data…</div> : report && <>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{[{ label: 'Total assets', value: report.summary.totalAssets }, ...statuses.map(item => ({ label: item.replace('_', ' ').toLowerCase(), value: report.summary.statusCounts[item] }))].map(card => <article key={card.label} className="rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-[0_2px_8px_rgba(16,29,53,.04)]"><p className="text-sm capitalize text-slate-500">{card.label}</p><p className={`mt-2 text-3xl font-semibold ${card.label === 'total assets' ? 'text-[#1d3557]' : 'text-slate-900'}`}>{card.value}</p></article>)}</div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-sm md:p-6"><h2 className="font-semibold">Assets by department</h2><p className="mt-1 text-sm text-slate-500">Current inventory distribution</p>{report.departments.length ? <div className="mt-5 space-y-4">{report.departments.map(department => <div key={department.departmentId ?? department.department}><div className="mb-1 flex justify-between text-sm"><span>{department.department}</span><span className="font-semibold">{department.total}</span></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-700" style={{ width: `${(department.total / maxDepartment) * 100}%` }}/></div></div>)}</div> : <p className="py-8 text-center text-sm text-slate-500">No department data available.</p>}</section>
        <section className="rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-sm md:p-6"><h2 className="font-semibold">Assets by status</h2><p className="mt-1 text-sm text-slate-500">Status distribution across permitted assets</p><div className="mt-5 space-y-4">{statuses.map(item => <div key={item}><div className="mb-1 flex justify-between text-sm"><span>{item.replace('_', ' ')}</span><span className="font-semibold">{report.summary.statusCounts[item]}</span></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${(report.summary.statusCounts[item] / maxStatus) * 100}%`, backgroundColor: colors[item] }}/></div></div>)}</div></section>
      </div>
      <section className="mt-5 rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-sm md:p-6"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Department status breakdown</h2><p className="mt-1 text-sm text-slate-500">Count by department and asset status</p></div><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">{report.summary.underRepair} under repair</span></div><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="border-b text-xs uppercase text-slate-500"><tr><th className="px-3 py-3">Department</th>{statuses.map(item => <th className="px-3 py-3" key={item}>{item.replace('_', ' ')}</th>)}<th className="px-3 py-3">Total</th></tr></thead><tbody>{report.departments.map(department => <tr key={department.departmentId ?? department.department} className="border-b last:border-0"><td className="px-3 py-3 font-medium">{department.department}</td>{statuses.map(item => <td className="px-3 py-3" key={item}>{department.statuses[item]}</td>)}<td className="px-3 py-3 font-semibold">{department.total}</td></tr>)}{!report.departments.length && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">No department results.</td></tr>}</tbody></table></div></section>
      <section className="mt-5 rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-sm md:p-6"><div><h2 className="font-semibold">Under-repair assets</h2><p className="mt-1 text-sm text-slate-500">Assets currently marked for maintenance</p></div><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="border-b text-xs uppercase text-slate-500"><tr>{['Asset', 'Category', 'Department', 'Room', 'Status'].map(label => <th className="px-3 py-3" key={label}>{label}</th>)}</tr></thead><tbody>{report.underRepairAssets.map(asset => <tr className="border-b last:border-0" key={asset.assetCode}><td className="px-3 py-3"><b>{asset.assetCode}</b><div className="text-slate-500">{asset.name}</div></td><td className="px-3 py-3">{asset.category}</td><td className="px-3 py-3">{asset.department}</td><td className="px-3 py-3">{asset.room ?? '—'}</td><td className="px-3 py-3"><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">{asset.status}</span></td></tr>)}{!report.underRepairAssets.length && <tr><td colSpan={5} className="px-3 py-7 text-center text-slate-500">No assets currently under repair.</td></tr>}</tbody></table></div></section>
    </>}
  </main>;
}

export default function ReportsPage() {
  return <WorkspaceShell><ReportsContent /></WorkspaceShell>;
}
