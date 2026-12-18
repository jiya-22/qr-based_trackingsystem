'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
type Label = { assetCode: string; name: string; url: string; image: string };
export default function LabelsPage() {
  const [labels, setLabels] = useState<Label[]>([]); const [error, setError] = useState('Loading labels…');
  useEffect(() => { fetch(`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api'}/assets/qr-labels`, { credentials: 'include', cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error(r.status === 401 ? 'Log in to view asset labels.' : 'Unable to load labels.'); const data = await r.json(); setLabels(data.labels); setError(''); }).catch(e => setError(e instanceof Error ? e.message : 'Unable to load labels.')); }, []);
  return <main className="labels-page"><header className="labels-header"><div><Link href="/">← Home</Link><h1>QR asset labels</h1><p>Each label links to the public asset record.</p></div><button onClick={() => window.print()} disabled={!labels.length}>Print label sheet</button></header>{error && <p role="status">{error}</p>}<section className="label-grid">{labels.map(label => <article className="asset-label" key={label.assetCode}><Image src={label.image} alt={`QR code for ${label.assetCode}`} width={150} height={150} unoptimized /><strong>{label.assetCode}</strong><span>{label.name}</span><a href={label.image} download={`${label.assetCode}.png`}>Download PNG</a></article>)}</section></main>;
}
