'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { WorkspaceShell } from '@/components/workspace-shell';
import { apiRequest, type Asset, type AssetStatus, type SessionUser } from '@/lib/api';

const statuses: AssetStatus[] = ['AVAILABLE', 'ALLOTTED', 'MAINTENANCE', 'RETIRED'];
const statusText: Record<AssetStatus, string> = { AVAILABLE: 'Available', ALLOTTED: 'Allotted', MAINTENANCE: 'Maintenance', RETIRED: 'Retired' };
type Department = { id: string; name: string };
type PageData = { page: number; limit: number; total: number; totalPages: number };

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [pagination, setPagination] = useState<PageData>({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const { user: currentUser } = await apiRequest<{ user: SessionUser }>('/auth/me');
        const query = new URLSearchParams({ page: String(page), limit: '20' });
        if (search) query.set('search', search);
        if (category.trim()) query.set('category', category.trim());
        if (status) query.set('status', status);
        if (departmentId && currentUser.role === 'ADMIN') query.set('departmentId', departmentId);
        const [result, lookups] = await Promise.all([
          apiRequest<{ data: Asset[]; pagination: PageData }>(`/assets?${query.toString()}`),
          currentUser.role === 'ADMIN'
            ? apiRequest<{ departments: Department[] }>('/allotments/lookups')
            : Promise.resolve(null),
        ]);
        if (!active) return;
        setUser(currentUser);
        setAssets(result.data);
        setPagination(result.pagination);
        if (lookups) setDepartments(lookups.departments);
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Unable to load assets.');
          setAssets([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [page, search, category, status, departmentId, refreshKey]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  const canManage = user?.role === 'ADMIN' || user?.role === 'DEPARTMENT_HEAD';
  const control = 'rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500';

  return <WorkspaceShell>
    <main className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-blue-700">Inventory</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#101d35]">Assets</h1><p className="mt-2 text-sm text-slate-600">{user?.role === 'STAFF' ? 'Assets currently assigned to you.' : user?.role === 'DEPARTMENT_HEAD' ? 'Assets registered to your department.' : 'Search and manage the organization’s asset records.'}</p></div>{canManage && <Link href="/assets/new" className="inline-flex items-center gap-2 rounded-lg bg-[#1d3557] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#284a75]"><Plus size={17}/>Add asset</Link>}</div>

      <section aria-label="Asset filters" className="mt-6 rounded-xl border border-[#e4e9f0] bg-white p-4 shadow-sm md:p-5">
        <form onSubmit={applySearch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1.5fr)_minmax(160px,1fr)_minmax(160px,1fr)_minmax(170px,1fr)_auto]">
          <label className="text-xs font-medium text-slate-600">Search by name or code<input value={searchInput} onChange={event => setSearchInput(event.target.value)} className={`${control} mt-1 block w-full`} placeholder="e.g. laptop or COMP-PC-014" /></label>
          <label className="text-xs font-medium text-slate-600">Category<input value={category} onChange={event => { setCategory(event.target.value); setPage(1); }} className={`${control} mt-1 block w-full`} placeholder="Any category" /></label>
          <label className="text-xs font-medium text-slate-600">Status<select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} className={`${control} mt-1 block w-full`}><option value="">All statuses</option>{statuses.map(item => <option key={item} value={item}>{statusText[item]}</option>)}</select></label>
          {user?.role === 'ADMIN' && <label className="text-xs font-medium text-slate-600">Department<select value={departmentId} onChange={event => { setDepartmentId(event.target.value); setPage(1); }} className={`${control} mt-1 block w-full`}><option value="">All departments</option>{departments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
          <button className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"><Search size={16}/>Search</button>
        </form>
      </section>

      {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error} <button onClick={() => { setRefreshKey(value => value + 1); setPage(1); }} className="ml-2 font-semibold underline">Retry</button></div>}

      <section className="mt-5 rounded-xl border border-[#e4e9f0] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4"><h2 className="font-semibold">Asset records</h2>{!loading && <p className="text-sm text-slate-500">{pagination.total} {pagination.total === 1 ? 'asset' : 'assets'}</p>}</div>
        {loading ? <div role="status" className="py-16 text-center text-sm text-slate-500">Loading asset records…</div> : assets.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500"><tr>{['Asset','Category','Department','Room','Status',''].map((item, index) => <th key={`${item}-${index}`} className="px-4 py-3">{item}</th>)}</tr></thead><tbody>{assets.map(asset => <tr key={asset.id} className="border-b last:border-0 hover:bg-slate-50/70"><td className="px-4 py-3"><span className="font-mono text-xs text-slate-500">{asset.assetCode}</span><p className="mt-0.5 font-medium text-slate-900">{asset.name}</p></td><td className="px-4 py-3">{asset.category}</td><td className="px-4 py-3">{asset.department?.name ?? departments.find(item => item.id === asset.departmentId)?.name ?? '—'}</td><td className="px-4 py-3">{asset.room || '—'}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${asset.status === 'MAINTENANCE' ? 'bg-amber-50 text-amber-800' : asset.status === 'RETIRED' ? 'bg-slate-100 text-slate-600' : asset.status === 'ALLOTTED' ? 'bg-blue-50 text-blue-800' : 'bg-emerald-50 text-emerald-800'}`}>{statusText[asset.status]}</span></td><td className="px-4 py-3 text-right"><Link href={`/assets/${asset.id}`} className="font-semibold text-blue-800 hover:underline">View</Link></td></tr>)}</tbody></table></div> : <div className="px-5 py-14 text-center"><p className="font-medium text-slate-800">No assets found</p><p className="mt-1 text-sm text-slate-500">Try changing your search or filters.</p>{canManage && <Link href="/assets/new" className="mt-4 inline-flex text-sm font-semibold text-blue-800">Create an asset</Link>}</div>}
        {!loading && pagination.totalPages > 1 && <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4 text-sm"><span className="text-slate-500">Page {pagination.page} of {pagination.totalPages}</span><div className="flex gap-2"><button disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))} className="rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-50">Previous</button><button disabled={page >= pagination.totalPages} onClick={() => setPage(value => Math.min(pagination.totalPages, value + 1))} className="rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-50">Next</button></div></div>}
      </section>
    </main>
  </WorkspaceShell>;
}
