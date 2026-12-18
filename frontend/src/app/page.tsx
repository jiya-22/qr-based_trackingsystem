'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Activity, ArrowRight, Boxes, CircleAlert, ClipboardList, PackageCheck, QrCode, RefreshCw } from 'lucide-react';
import { WorkspaceShell } from '@/components/workspace-shell';
import { apiRequest, type Asset, type AssetStatus, type SessionUser } from '@/lib/api';

type DashboardReport = { summary: { totalAssets: number; underRepair: number; statusCounts: Record<AssetStatus, number> } };
type HistoryItem = { id: string; action: string; timestamp: string; asset: { assetCode: string; name: string }; previousStaff?: { name: string } | null; newStaff?: { name: string } | null; performedBy?: { name: string } | null };

const statusLabels: Record<AssetStatus, string> = { AVAILABLE: 'Available', ALLOTTED: 'Allotted', MAINTENANCE: 'Maintenance', RETIRED: 'Retired' };

function DashboardContent() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meResponse, reportResponse, assetResponse, historyResponse] = await Promise.all([
        apiRequest<{ user: SessionUser }>('/auth/me'),
        apiRequest<DashboardReport>('/reports'),
        apiRequest<{ data: Asset[] }>('/assets?limit=6'),
        apiRequest<{ data: HistoryItem[] }>('/allotments/history'),
      ]);
      setUser(meResponse.user);
      setReport(reportResponse);
      setAssets(assetResponse.data);
      setHistory(historyResponse.data.slice(0, 5));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const canManage = user?.role === 'ADMIN' || user?.role === 'DEPARTMENT_HEAD';
  const quickLinks: Array<{ href: string; label: string; description: string; icon: typeof Boxes }> = [
    { href: '/assets', label: 'Asset inventory', description: 'Search, filter and open asset records.', icon: Boxes },
    { href: '/qr-labels', label: 'QR labels', description: 'Download QR codes or print a label sheet.', icon: QrCode },
    ...(canManage ? [{ href: '/allotments', label: 'Asset operations', description: 'Allot, transfer or return assets.', icon: ClipboardList }] : []),
    { href: '/reports', label: 'Reports & analytics', description: 'Review scoped totals and export CSV.', icon: Activity },
  ];

  return <WorkspaceShell>
    <main className="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-blue-700">4ARKS workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#101d35]">{user ? `Welcome, ${user.name.split(' ')[0]}` : 'Dashboard'}</h1><p className="mt-2 text-sm text-slate-600">{user?.role === 'STAFF' ? 'Your currently assigned assets and activity.' : user?.role === 'DEPARTMENT_HEAD' ? 'Your department inventory and asset activity.' : 'Organization-wide inventory and asset activity.'}</p></div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"><RefreshCw size={16} className={loading ? 'animate-spin' : ''}/>Refresh</button>
      </div>

      {error && <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><span>{error}</span><button onClick={() => void load()} className="font-semibold underline">Try again</button></div>}

      {loading && !report ? <div role="status" className="py-20 text-center text-sm text-slate-500">Loading your dashboard…</div> : report && <>
        <section aria-label="Asset summary" className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard label="Assets in scope" value={report.summary.totalAssets} icon={Boxes} />
          {(Object.keys(statusLabels) as AssetStatus[]).map(status => <SummaryCard key={status} label={statusLabels[status]} value={report.summary.statusCounts[status]} icon={status === 'MAINTENANCE' ? CircleAlert : status === 'ALLOTTED' ? PackageCheck : Activity} />)}
        </section>

        <section className="mt-8"><div className="mb-4 flex items-end justify-between gap-3"><div><h2 className="text-xl font-semibold">Workspace shortcuts</h2><p className="mt-1 text-sm text-slate-500">Available actions for your account.</p></div><Link href="/assets" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-800">All assets <ArrowRight size={15}/></Link></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{quickLinks.map(({ href, label, description, icon: Icon }) => <Link href={href} key={href} className="group rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-[0_2px_8px_rgba(16,29,53,.04)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"><Icon className="mb-4 size-5 text-blue-700"/><h3 className="font-semibold text-[#101d35]">{label}</h3><p className="mt-1 text-sm leading-6 text-slate-500">{description}</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue-800">Open <ArrowRight size={14} className="transition group-hover:translate-x-1"/></span></Link>)}</div>
        </section>

        <div className="mt-8 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
          <section className="rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-sm md:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Recently added assets</h2><p className="mt-1 text-sm text-slate-500">Most recently registered records in your scope.</p></div><Link href="/assets" className="text-sm font-semibold text-blue-800">View inventory</Link></div>
            {loading && assets.length === 0 ? <p role="status" className="py-8 text-center text-sm text-slate-500">Loading assets…</p> : assets.length ? <div className="mt-4 divide-y divide-slate-100">{assets.map(asset => <Link key={asset.id} href={`/assets/${asset.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><span className="font-mono text-xs text-slate-500">{asset.assetCode}</span><p className="mt-0.5 text-sm font-medium">{asset.name}</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{statusLabels[asset.status]}</span></Link>)}</div> : <p className="py-8 text-center text-sm text-slate-500">No assets are available in this scope yet.</p>}
          </section>

          <section className="rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-sm md:p-6"><div><h2 className="font-semibold">Recent custody activity</h2><p className="mt-1 text-sm text-slate-500">Allotments, transfers and returns.</p></div>
            {history.length ? <ol className="mt-4 space-y-4">{history.map(item => <li key={item.id} className="border-l-2 border-blue-100 pl-4"><div className="flex flex-wrap justify-between gap-2"><b className="text-sm">{item.action}</b><time className="text-xs text-slate-500">{new Date(item.timestamp).toLocaleDateString()}</time></div><p className="mt-1 text-sm text-slate-600">{item.asset.assetCode} · {item.asset.name}</p><p className="mt-1 text-xs text-slate-500">By {item.performedBy?.name ?? '—'}</p></li>)}</ol> : <p className="py-8 text-center text-sm text-slate-500">No custody activity in your scope yet.</p>}
            {user?.role !== 'STAFF' && <Link href="/allotments" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-blue-800">Open full history <ArrowRight size={14}/></Link>}
          </section>
        </div>
      </>}
    </main>
  </WorkspaceShell>;
}

function SummaryCard({ label, value, icon: Icon }: { label: string; value: number; icon: typeof Boxes }) {
  return <article className="rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-[0_2px_8px_rgba(16,29,53,.04)]"><div className="flex items-center justify-between gap-3"><p className="text-sm text-slate-500">{label}</p><Icon size={17} className="text-blue-700"/></div><p className="mt-3 text-3xl font-semibold tracking-tight text-[#1d3557]">{value}</p></article>;
}

export default function Home() {
  return <DashboardContent/>;
}
