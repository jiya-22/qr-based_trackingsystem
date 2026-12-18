'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Printer, RefreshCw } from 'lucide-react';
import { WorkspaceShell } from '@/components/workspace-shell';
import { apiRequest, downloadApiFile } from '@/lib/api';

type Label = { id: string; assetCode: string; name: string; url: string; image: string };

function LabelsContent() {
  const [labels, setLabels] = useState<Label[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [downloadNotice, setDownloadNotice] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<{ labels: Label[] }>('/assets/qr-labels');
      setLabels(data.labels);
    } catch (reason) {
      setLabels([]);
      setError(reason instanceof Error ? reason.message : 'Unable to load labels.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load, refreshKey]);

  async function downloadLabel(label: Label) {
    setDownloading(label.assetCode);
    setDownloadError('');
    setDownloadNotice('');
    try {
      await downloadApiFile(`/assets/${encodeURIComponent(label.id)}/qr.png`, `${label.assetCode}.png`);
      setDownloadNotice(`${label.assetCode}.png downloaded.`);
    } catch (reason) {
      setDownloadError(reason instanceof Error ? reason.message : 'Unable to download this label.');
    } finally {
      setDownloading('');
    }
  }

  return <main className="labels-page">
    <header className="labels-header">
      <div><Link href="/">← Home</Link><h1>QR asset labels</h1><p>Each label links to the public asset record. Labels shown are limited to assets in your scope.</p></div>
      <div className="flex flex-wrap gap-2 print:hidden">
        <button type="button" onClick={() => setRefreshKey(value => value + 1)} disabled={loading} className="secondary inline-flex items-center gap-2 !bg-[#e8eeec] !text-[#172033] disabled:opacity-60"><RefreshCw size={16}/>Refresh</button>
        <button type="button" onClick={() => window.print()} disabled={!labels.length || loading} className="inline-flex items-center gap-2 disabled:opacity-50"><Printer size={16}/>Print label sheet</button>
      </div>
    </header>
    {downloadError && <p role="alert" className="mb-3 text-sm text-red-700">{downloadError}</p>}
    {downloadNotice && <p role="status" className="mb-3 text-sm text-emerald-700">{downloadNotice}</p>}
    {loading ? <p role="status" className="py-12 text-center text-sm text-slate-600">Loading asset labels…</p> : error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><p>{error}</p><button type="button" onClick={() => setRefreshKey(value => value + 1)} className="mt-2 font-semibold underline">Try again</button></div> : labels.length ? <section className="label-grid" aria-label="Printable asset labels">{labels.map(label => <article className="asset-label" key={label.assetCode}>
      <img src={label.image} alt={`QR code for ${label.assetCode}`} width={150} height={150} />
      <strong>{label.assetCode}</strong>
      <span>{label.name}</span>
      <button type="button" onClick={() => void downloadLabel(label)} disabled={downloading === label.assetCode} className="inline-flex items-center gap-1 text-sm font-medium text-[#176b57] underline disabled:opacity-60 print:hidden"><Download size={14}/>{downloading === label.assetCode ? 'Preparing…' : 'Download PNG'}</button>
    </article>)}</section> : <div className="rounded-xl border border-slate-200 bg-white p-8 text-center"><p className="font-medium text-slate-800">No labels available</p><p className="mt-1 text-sm text-slate-500">There are no assets in your scope to print yet.</p></div>}
  </main>;
}

export default function LabelsPage() {
  return <WorkspaceShell><LabelsContent/></WorkspaceShell>;
}
