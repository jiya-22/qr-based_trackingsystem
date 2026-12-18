'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ApiRequestError, apiRequest } from '@/lib/api';

type Asset = { name: string; assetCode: string; category: string; department: string | null; room: string | null; status: string };

export default function PublicAssetPage() {
  const { code } = useParams<{ code: string }>();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<{ asset: Asset }>(`/public/assets/${encodeURIComponent(code)}`)
      .then(data => { if (active) setAsset(data.asset); })
      .catch(reason => {
        if (!active) return;
        setAsset(null);
        if (reason instanceof ApiRequestError) {
          setError(reason.status === 404 ? 'Asset not found. This label may be outdated.' : reason.status === 400 ? 'This QR code does not contain a valid asset code.' : reason.status === 0 ? 'Could not connect to the asset service. Check your connection and try again.' : reason.message || 'Unable to load asset details.');
        } else {
          setError('Unable to load asset details.');
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [code, refreshKey]);

  return <main className="qr-page">
    <Link href="/scan">← QR scanner</Link>
    {loading ? <p role="status" className="py-12 text-center text-slate-600">Looking up asset details…</p> : asset ? <>
      <p className="eyebrow">4ARKS · PUBLIC ASSET RECORD</p>
      <h1>{asset.name}</h1>
      <p className="asset-code">{asset.assetCode}</p>
      <dl className="asset-facts">
        {[['Category', asset.category], ['Department', asset.department || 'Not assigned'], ['Room', asset.room || 'Not specified'], ['Current status', asset.status.replaceAll('_', ' ').toLowerCase()]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <p className="privacy-note">This public record contains basic asset information only.</p>
      <div className="mt-6 border-t border-slate-200 pt-5 text-center"><Link href="/login" className="text-sm font-medium">Sign in for full asset details →</Link></div>
    </> : <div role="alert" className="py-10 text-center"><p className="qr-error">{error}</p><div className="mt-4 flex flex-wrap justify-center gap-3"><button type="button" onClick={() => setRefreshKey(value => value + 1)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Try again</button><Link href="/scan" className="rounded-lg bg-[#176b57] px-4 py-2 text-sm font-semibold text-white">Scan another label</Link></div></div>}
  </main>;
}
