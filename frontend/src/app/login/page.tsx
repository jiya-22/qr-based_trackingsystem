'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { LockKeyhole } from 'lucide-react';
import { apiJson, apiRequest, type SessionUser } from '@/lib/api';

type DemoAccount = { label: string; role: string; email: string; password?: string };
const demoLabels = ['Admin', 'Department Head', 'Staff'];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [demoError, setDemoError] = useState('');
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  useEffect(() => {
    let active = true;
    apiRequest<{ accounts: DemoAccount[] }>('/auth/demo-accounts')
      .then(data => { if (active) setDemoAccounts(data.accounts); })
      .catch(() => { if (active) setDemoError('Could not load demo credentials. Try an account button again.'); });
    return () => { active = false; };
  }, []);

  async function chooseDemo(label: string) {
    setDemoError('');
    setDemoBusy(true);
    try {
      const data = await apiRequest<{ accounts: DemoAccount[] }>('/auth/demo-accounts');
      setDemoAccounts(data.accounts);
      const account = data.accounts.find(item => item.label === label);
      if (!account) throw new Error('Demo account is not configured.');
      setEmail(account.email);
      setPassword(account.password ?? '');
      setShowPassword(false);
      setError('');
    } catch (reason) {
      setDemoError(reason instanceof Error ? reason.message : 'Unable to load demo account.');
    } finally {
      setDemoBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      await apiJson<{ user: SessionUser }>('/auth/login', { email: email.trim(), password });
      const next = new URLSearchParams(window.location.search).get('next');
      const destination = next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') ? next : '/';
      window.location.assign(destination);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to connect to the login service.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f7fa] px-5 py-12 text-[#172033]">
      <div className="mx-auto max-w-md">
        <Link href="/" className="mb-8 inline-flex items-center gap-3 font-semibold text-[#101d35]">
          <span className="grid size-9 place-items-center rounded-lg bg-[#1d3557] text-white">4</span>4ARKS Asset Tracking
        </Link>
        <section className="rounded-2xl border border-[#e4e9f0] bg-white p-7 shadow-sm">
          <LockKeyhole className="mb-4 size-6 text-[#2563eb]" />
          <h1 className="text-2xl font-semibold text-[#101d35]">Welcome back</h1>
          <p className="mt-2 text-sm text-[#697586]">Sign in to your asset tracking account.</p>
          <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
            <h2 className="text-sm font-semibold text-[#172033]">Try Demo Account</h2>
            <p className="mt-1 text-xs text-[#697586]">Evaluation use only. Choose an account to fill its credentials, then press Login. If no password is filled, enter it separately.</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {demoLabels.map(label => <button key={label} type="button" disabled={demoBusy || busy} onClick={() => void chooseDemo(label)} className="rounded-lg border border-[#d8dee8] bg-white px-2 py-2 text-xs font-medium hover:border-blue-400 disabled:opacity-60">{label}</button>)}
            </div>
            {demoAccounts.length > 0 && <div className="mt-4 space-y-3" aria-label="Demo account credentials">
              {demoAccounts.map(account => <div key={account.email} className="rounded-lg border border-blue-100 bg-white p-3 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">{account.label}</p>
                <p className="mt-1 break-all"><span className="font-medium">Username:</span> {account.email}</p>
                <p className="mt-1 break-all"><span className="font-medium">Password:</span> {account.password ?? 'Enter your demo password'}</p>
              </div>)}
            </div>}
            {demoBusy && <p role="status" className="mt-2 text-xs text-slate-600">Loading demo account…</p>}
            {demoError && <p role="alert" className="mt-2 text-xs text-red-700">{demoError}</p>}
          </div>
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <label className="block text-sm font-medium">Email<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#d8dee8] px-3 py-2.5 outline-none focus:border-blue-500" placeholder="name@example.com" /></label>
            <label className="block text-sm font-medium">Password<input required type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#d8dee8] px-3 py-2.5 outline-none focus:border-blue-500" placeholder="Enter your password" /></label>
            <button type="button" onClick={() => setShowPassword(value => !value)} className="text-xs font-medium text-blue-700 hover:underline">{showPassword ? 'Hide password' : 'Show password'}</button>
            {error && <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button disabled={busy} className="w-full rounded-lg bg-[#1d3557] px-4 py-2.5 font-medium text-white hover:bg-[#284a75] disabled:opacity-60">{busy ? 'Signing in…' : 'Login'}</button>
          </form>
        </section>
        <p className="mt-4 text-center text-xs text-[#697586]">No public registration is available.</p>
      </div>
    </main>
  );
}
