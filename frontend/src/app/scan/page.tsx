'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function ScanPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const scanner = useRef<import('html5-qrcode').Html5Qrcode | null>(null);
  const handled = useRef(false);

  async function start() {
    setError(''); setStarting(true); handled.current = false;
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const instance = new Html5Qrcode('qr-reader'); scanner.current = instance;
      await instance.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, async decoded => {
        if (handled.current) return;
        let code: string;
        try {
          const url = new URL(decoded);
          if (url.origin !== window.location.origin) throw new Error();
          const match = url.pathname.match(/^\/scan\/([A-Z0-9]+(?:-[A-Z0-9]+)*)\/?$/);
          if (!match) throw new Error();
          code = match[1];
        } catch { handled.current = true; setError('This QR code is not a valid 4ARKS asset link.'); await instance.pause(true); return; }
        handled.current = true;
        try {
          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api'}/public/assets/${encodeURIComponent(code)}`, { cache: 'no-store' });
          if (!response.ok) { setError(response.status === 404 ? 'No asset was found for this QR code.' : 'Could not verify this asset. Please try again.'); await instance.pause(true); return; }
          router.push(`/scan/${encodeURIComponent(code)}`);
        } catch { setError('Could not connect to the asset service. Check your connection and try again.'); await instance.pause(true); }
      }, () => {});
    } catch (e) {
      const name = e instanceof Error ? e.name : '';
      setError(name === 'NotAllowedError' || name === 'PermissionDeniedError' ? 'Camera permission was denied. Allow camera access in your browser settings, then try again.' : name === 'NotFoundError' ? 'No camera was found on this device.' : `Unable to start the camera. Use HTTPS (or localhost) and allow camera access. ${e instanceof Error ? e.message : ''}`);
    } finally { setStarting(false); }
  }
  async function stop() { if (scanner.current?.isScanning) await scanner.current.stop().catch(() => {}); }
  useEffect(() => () => { void stop(); }, []);
  return <main className="qr-page"><Link href="/">← Home</Link><h1>Scan an asset QR code</h1><p>Allow camera access and point your camera at a 4ARKS asset label.</p><div id="qr-reader" className="qr-reader"/><div className="qr-actions"><button onClick={() => void start()} disabled={starting}>{starting ? 'Starting camera…' : 'Start camera'}</button><button className="secondary" onClick={() => void stop()}>Stop camera</button></div>{error && <p role="alert" className="qr-error">{error}</p>}</main>;
}
