'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiUrl } from '@/lib/api';

type ScannerInstance = import('html5-qrcode').Html5Qrcode;

async function closeScanner(instance: ScannerInstance | null) {
  if (!instance) return;
  try {
    if (instance.isScanning) await instance.stop();
  } catch {
    // The camera may already have stopped or been released by the browser.
  }
  try {
    instance.clear();
  } catch {
    // Clearing is best-effort once the scanner has stopped.
  }
}

export default function ScanPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const scanner = useRef<ScannerInstance | null>(null);
  const active = useRef(false);
  const handled = useRef(false);
  const generation = useRef(0);

  async function handleDecoded(decoded: string, instance: ScannerInstance | null) {
    if (handled.current) return;
    let code: string;
    try {
      const url = new URL(decoded);
      if (url.origin !== window.location.origin) throw new Error('origin');
      const match = url.pathname.match(/^\/scan\/([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)\/?$/);
      if (!match) throw new Error('path');
      code = match[1];
    } catch {
      handled.current = true;
      setError('This QR code is not a valid 4ARKS asset link.');
      try { instance?.pause(true); } catch { /* Camera may no longer be active. */ }
      return;
    }

    handled.current = true;
    try {
      const response = await fetch(apiUrl(`/public/assets/${encodeURIComponent(code)}`), { cache: 'no-store' });
      if (!response.ok) {
        setError(response.status === 404 ? 'No asset was found for this QR code.' : response.status === 400 ? 'This QR code does not contain a valid asset code.' : 'Could not verify this asset. Please try again.');
        try { instance?.pause(true); } catch { /* Camera may no longer be active. */ }
        return;
      }
      router.push(`/scan/${encodeURIComponent(code)}`);
    } catch {
      setError('Could not connect to the asset service. Check your connection and try again.');
      try { instance?.pause(true); } catch { /* Camera may no longer be active. */ }
    }
  }

  async function start() {
    if (starting || active.current || readingFile) return;
    const attempt = ++generation.current;
    setError('');
    setStarting(true);
    handled.current = false;
    let instance: ScannerInstance | null = null;
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      if (attempt !== generation.current) return;
      const container = document.getElementById('qr-reader');
      if (!container) throw new Error('Scanner container is unavailable.');
      container.innerHTML = '';
      instance = new Html5Qrcode('qr-reader');
      scanner.current = instance;
      await instance.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, decoded => { void handleDecoded(decoded, instance!); }, () => {});
      if (attempt !== generation.current) { await closeScanner(instance); return; }
      active.current = true;
      setScanning(true);
    } catch (reason) {
      await closeScanner(instance);
      if (attempt !== generation.current) return;
      scanner.current = null;
      active.current = false;
      setScanning(false);
      const name = reason instanceof Error ? reason.name : '';
      const detail = reason instanceof Error ? reason.message : typeof reason === 'string' ? reason : '';
      setError(name === 'NotAllowedError' || name === 'PermissionDeniedError' || /notallowed|permission/i.test(detail)
        ? 'Camera access is blocked. Open your browser’s site settings, allow Camera for this site, then return here and try again. Also check your device’s camera permissions.'
        : name === 'NotFoundError' || /notfound|no camera/i.test(detail)
          ? 'No camera was found on this device.'
          : 'Unable to start the camera. Check that your camera is connected, not in use by another app, and allowed in your browser and device settings.');
    } finally {
      if (attempt === generation.current) setStarting(false);
    }
  }

  async function stop() {
    generation.current += 1;
    const instance = scanner.current;
    scanner.current = null;
    active.current = false;
    handled.current = false;
    await closeScanner(instance);
    setStarting(false);
    setScanning(false);
  }

  async function restart() {
    await stop();
    await start();
  }

  async function scanImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || starting || scanning || readingFile) return;
    setError('');
    setReadingFile(true);
    handled.current = false;
    let instance: ScannerInstance | null = null;
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      instance = new Html5Qrcode('qr-file-reader');
      const decoded = await instance.scanFile(file, false);
      await handleDecoded(decoded, null);
    } catch {
      setError('Could not read a QR code from this image. Choose a clear image of a 4ARKS label and try again.');
    } finally {
      await closeScanner(instance);
      setReadingFile(false);
    }
  }

  useEffect(() => () => {
    generation.current += 1;
    const instance = scanner.current;
    scanner.current = null;
    active.current = false;
    void closeScanner(instance);
  }, []);

  return <main className="qr-page">
    <Link href="/">← Home</Link>
    <h1>Scan an asset QR code</h1>
    <p>Allow camera access and point your camera at a 4ARKS asset label. Only labels from this site are accepted.</p>
    <p className="mt-3 text-sm text-slate-600">If access is blocked, select the site settings icon beside the address bar and allow Camera. On a phone, also allow camera access for your browser in device settings.</p>
    <div id="qr-reader" className="qr-reader" />
    <div className="qr-actions">
      <button type="button" onClick={() => void start()} disabled={starting || scanning || readingFile}>{starting ? 'Starting camera…' : 'Start camera'}</button>
      <button type="button" className="secondary" onClick={() => void stop()} disabled={!scanning && !starting}>Stop camera</button>
    </div>
    <div className="mt-5 text-center">
      <label htmlFor="qr-image" className="text-sm font-medium text-blue-700">{readingFile ? 'Reading image…' : 'Or choose a QR image from your device'}</label>
      <input id="qr-image" type="file" accept="image/*" onChange={event => void scanImage(event)} disabled={starting || scanning || readingFile} className="mx-auto mt-2 block max-w-full text-sm" />
      <div id="qr-file-reader" className="hidden" />
    </div>
    {scanning && <p role="status" className="mt-4 text-center text-sm text-slate-600">{error ? 'Camera paused. Try scanning again or stop the camera.' : 'Camera active — scanning for a QR code…'}</p>}
    {error && <div className="mt-4 text-center"><p role="alert" className="qr-error">{error}</p>{scanning && <button type="button" onClick={() => void restart()} className="mt-3 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Scan another code</button>}</div>}
  </main>;
}
