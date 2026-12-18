'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

type Asset = { name: string; assetCode: string; category: string; department: string | null; room: string | null; status: string };
export default function PublicAssetPage() {
  const { code } = useParams<{ code: string }>();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [error, setError] = useState('Loading asset details…');
  useEffect(() => { let active = true; fetch(`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api'}/public/assets/${encodeURIComponent(code)}`, { cache: 'no-store' }).then(async response => { if (!response.ok) throw new Error(response.status === 404 ? 'Asset not found. This label may be outdated.' : 'Unable to load asset details.'); const data = await response.json(); if (active) { setAsset(data.asset); setError(''); } }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Unable to load asset details.'); }); return () => { active = false; }; }, [code]);
  return <main className="qr-page"><Link href="/scan">← QR scanner</Link>{asset ? <><p className="eyebrow">4ARKS · PUBLIC ASSET RECORD</p><h1>{asset.name}</h1><p className="asset-code">{asset.assetCode}</p><dl className="asset-facts">{[['Category', asset.category], ['Department', asset.department || 'Not assigned'], ['Room', asset.room || 'Not specified'], ['Current status', asset.status.replaceAll('_', ' ').toLowerCase()]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className="privacy-note">This public record contains basic asset information only.</p></> : <p role="status">{error}</p>}</main>;
}
