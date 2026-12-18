import { Activity, Boxes, QrCode, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { getApiHealth } from '@/lib/api';

export const dynamic = 'force-dynamic';

export default async function Home() {
  let apiMessage = 'API unavailable';
  try {
    const health = await getApiHealth();
    apiMessage = `${health.service} is ${health.status}`;
  } catch {
    apiMessage = 'Start the backend to connect';
  }

  return (
    <main className="min-h-screen bg-[#f5f7fa] text-[#172033]">
      <header className="flex h-[72px] items-center justify-between border-b border-[#e4e9f0] bg-white px-6 md:px-12">
        <Link className="flex items-center gap-3 font-semibold text-[#101d35]" href="/">
          <span className="grid size-9 place-items-center rounded-lg bg-[#1d3557] text-white">4</span>
          <span>4ARKS <span className="font-normal text-[#697586]">Asset Tracking</span></span>
        </Link>
        <nav className="flex gap-4"><Link href="/scan" className="text-sm font-medium">Scan QR</Link><Link href="/qr-labels" className="text-sm font-medium">QR labels</Link><Link href="/login" className="rounded-full bg-[#eff6ff] px-3 py-1.5 text-xs font-medium text-[#1d3557] hover:bg-[#dbeafe]">Login</Link></nav>
      </header>
      <section className="mx-auto max-w-6xl px-6 py-16 md:px-12">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[.14em] text-[#2563eb]">Asset visibility, made simple</p>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-[#101d35] md:text-5xl">Your asset tracking workspace starts here.</h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-[#697586]">Manage asset records, print QR labels, and look up public asset details by scanning.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Boxes, title: 'Asset inventory', text: 'Workspace prepared for your inventory.' },
            { icon: QrCode, title: 'QR labels & scanning', text: 'Generate printable labels and scan with your device camera.' },
            { icon: Activity, title: 'API connection', text: apiMessage },
            { icon: ShieldCheck, title: 'Foundation', text: 'TypeScript across the application.' },
          ].map(({ icon: Icon, title, text }) => (
            <article key={title} className="rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-[0_2px_8px_rgba(16,29,53,.05)]">
              <Icon aria-hidden="true" className="mb-5 size-5 text-[#2563eb]" />
              <h2 className="font-semibold text-[#101d35]">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-[#697586]">{text}</p>
            </article>
          ))}
        </div>
         <div className="mt-8 flex gap-4 text-sm font-medium"><Link href="/scan">Open camera scanner →</Link><Link href="/qr-labels">View printable labels →</Link><Link href="/allotments">Manage allotments →</Link></div>
      </section>
    </main>
  );
}
