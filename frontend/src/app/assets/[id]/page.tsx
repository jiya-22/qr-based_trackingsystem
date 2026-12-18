'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Download, Pencil, QrCode, RefreshCw } from 'lucide-react';
import { WorkspaceShell } from '@/components/workspace-shell';
import { apiRequest, apiUrl, downloadApiFile, type Asset, type AssetStatus, type SessionUser } from '@/lib/api';

const statusText: Record<AssetStatus, string> = { AVAILABLE: 'Available', ALLOTTED: 'Allotted', MAINTENANCE: 'Maintenance', RETIRED: 'Retired' };

function formatPurchaseDate(value: string | null) {
  if (!value) return '—';
  const date = value.slice(0, 10);
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function AssetDetail({ id }: { id: string }) {
  const [asset, setAsset] = useState<Asset | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [qrError, setQrError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [downloadNotice, setDownloadNotice] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [{ user: currentUser }, result] = await Promise.all([
        apiRequest<{ user: SessionUser }>('/auth/me'),
        apiRequest<{ asset: Asset }>(`/assets/${encodeURIComponent(id)}`),
      ]);
      setUser(currentUser);
      setAsset(result.asset);
    } catch (reason) {
      setAsset(null);
      setError(reason instanceof Error ? reason.message : 'Unable to load this asset.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  useEffect(() => {
    if (!asset) { setQrUrl(''); return; }
    let active = true;
    let objectUrl = '';
    setQrError('');
    setQrUrl('');
    fetch(apiUrl(`/assets/${encodeURIComponent(asset.id)}/qr.png`), { credentials: 'include', cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Unable to load the QR image.');
        const blob = await response.blob();
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setQrUrl(objectUrl);
      })
      .catch(reason => { if (active) setQrError(reason instanceof Error ? reason.message : 'Unable to load the QR image.'); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [asset]);

  async function downloadQr() {
    if (!asset) return;
    setDownloading(true);
    setDownloadError('');
    setDownloadNotice('');
    try {
      await downloadApiFile(`/assets/${encodeURIComponent(asset.id)}/qr.png`, `${asset.assetCode}.png`);
      setDownloadNotice(`${asset.assetCode}.png downloaded.`);
    } catch (reason) {
      setDownloadError(reason instanceof Error ? reason.message : 'Unable to download the QR label.');
    } finally {
      setDownloading(false);
    }
  }

  const canManage = user?.role === 'ADMIN' || user?.role === 'DEPARTMENT_HEAD';

  return <main className="mx-auto max-w-5xl px-5 py-8 md:px-8 md:py-10">
    <Link href="/assets" className="text-sm font-medium text-blue-800">← Asset inventory</Link>
    {loading ? <div role="status" className="py-24 text-center text-sm text-slate-500">Loading asset details…</div> : error || !asset ? <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"><p>{error || 'Asset not found.'}</p><button onClick={() => setRefreshKey(value => value + 1)} className="mt-3 font-semibold underline">Try again</button></div> : <>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div><p className="font-mono text-sm text-slate-500">{asset.assetCode}</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#101d35]">{asset.name}</h1><div className="mt-3 flex flex-wrap items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${asset.status === 'MAINTENANCE' ? 'bg-amber-50 text-amber-800' : asset.status === 'RETIRED' ? 'bg-slate-100 text-slate-600' : asset.status === 'ALLOTTED' ? 'bg-blue-50 text-blue-800' : 'bg-emerald-50 text-emerald-800'}`}>{statusText[asset.status]}</span><span className="text-sm text-slate-500">{asset.category}</span></div></div>
        <div className="flex flex-wrap gap-2"><button onClick={() => setRefreshKey(value => value + 1)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium hover:bg-slate-50"><RefreshCw size={15}/>Refresh</button>{canManage && <Link href={`/assets/${asset.id}/edit`} className="inline-flex items-center gap-2 rounded-lg bg-[#1d3557] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#284a75]"><Pencil size={15}/>Edit asset</Link>}</div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.35fr_.65fr]">
        <section className="rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-sm md:p-7"><h2 className="text-lg font-semibold">Asset information</h2><dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Asset code</dt><dd className="mt-1 font-mono text-sm font-semibold text-slate-900">{asset.assetCode}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Category</dt><dd className="mt-1 text-sm font-medium text-slate-900">{asset.category}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Department</dt><dd className="mt-1 text-sm font-medium text-slate-900">{asset.department?.name ?? 'Unassigned'}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Room / location</dt><dd className="mt-1 text-sm font-medium text-slate-900">{asset.room || 'Not specified'}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Purchase date</dt><dd className="mt-1 text-sm font-medium text-slate-900">{formatPurchaseDate(asset.purchaseDate)}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Cost</dt><dd className="mt-1 text-sm font-medium text-slate-900">{asset.cost === null ? 'Not recorded' : Number(asset.cost).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Status</dt><dd className="mt-1 text-sm font-medium text-slate-900">{statusText[asset.status]}</dd></div>
          <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Last updated</dt><dd className="mt-1 text-sm font-medium text-slate-900">{new Date(asset.updatedAt).toLocaleString()}</dd></div>
        </dl>
          {canManage && <div className="mt-6 border-t border-slate-100 pt-5"><Link href={`/allotments?assetId=${encodeURIComponent(asset.id)}`} className="inline-flex text-sm font-semibold text-blue-800">Manage allotment, transfer or return →</Link></div>}
        </section>

        <section className="rounded-xl border border-[#e4e9f0] bg-white p-5 text-center shadow-sm md:p-7"><h2 className="flex items-center justify-center gap-2 text-lg font-semibold"><QrCode size={19}/>QR label</h2><p className="mt-1 text-sm text-slate-500">Public lookup: {asset.assetCode}</p>
          <div className="mx-auto mt-5 grid min-h-[180px] max-w-[210px] place-items-center rounded-xl border border-slate-100 bg-slate-50/60 p-3">{qrUrl ? <img src={qrUrl} alt={`QR code for ${asset.assetCode}`} width={190} height={190} className="size-full max-w-[190px]" /> : qrError ? <p role="alert" className="text-xs text-red-700">{qrError}</p> : <p role="status" className="text-xs text-slate-500">Loading QR label…</p>}</div>
          {downloadError && <p role="alert" className="mt-3 text-xs text-red-700">{downloadError}</p>}
          {downloadNotice && <p role="status" className="mt-3 text-xs text-emerald-700">{downloadNotice}</p>}
          <div className="mt-4 flex flex-col gap-2"><button onClick={() => void downloadQr()} disabled={downloading || !qrUrl && !qrError} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1d3557] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Download size={15}/>{downloading ? 'Preparing download…' : 'Download PNG'}</button><Link href={`/scan/${encodeURIComponent(asset.assetCode)}`} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Open public record</Link></div>
        </section>
      </div>
    </>}
  </main>;
}

export default function AssetDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <WorkspaceShell><AssetDetail id={id} /></WorkspaceShell>;
}
