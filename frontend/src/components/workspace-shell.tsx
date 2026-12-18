'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { apiJson, apiRequest, type Role, type SessionUser } from '@/lib/api';

type WorkspaceShellProps = {
  children: ReactNode;
  allowedRoles?: Role[];
};

const navigation: Array<{ href: string; label: string; roles?: Role[] }> = [
  { href: '/', label: 'Dashboard' },
  { href: '/assets', label: 'Assets' },
  { href: '/qr-labels', label: 'QR labels' },
  { href: '/scan', label: 'Scan QR' },
  { href: '/allotments', label: 'Allotments', roles: ['ADMIN', 'DEPARTMENT_HEAD'] },
  { href: '/reports', label: 'Reports' },
];

function roleName(role: Role) {
  return role === 'ADMIN' ? 'Administrator' : role === 'DEPARTMENT_HEAD' ? 'Department Head' : 'Staff';
}

export function WorkspaceShell({ children, allowedRoles }: WorkspaceShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [logoutError, setLogoutError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<{ user: SessionUser }>('/auth/me')
      .then(({ user: sessionUser }) => { if (active) setUser(sessionUser); })
      .catch(error => {
        if (active) setAuthError(error instanceof Error ? error.message : 'Unable to verify your session.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function logout() {
    setLogoutError('');
    setLoggingOut(true);
    try {
      await apiJson<void>('/auth/logout', undefined, 'POST');
      router.replace('/login');
      router.refresh();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Unable to log out. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  }

  if (loading) {
    return <main className="grid min-h-screen place-items-center bg-slate-50 px-5 text-slate-600"><p role="status">Verifying your session…</p></main>;
  }

  if (!user) {
    return <main className="grid min-h-screen place-items-center bg-slate-50 px-5 text-slate-900">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
        <h1 className="text-xl font-semibold">Sign in to continue</h1>
        <p className="mt-2 text-sm text-slate-600">{authError || 'Your 4ARKS session is not active.'}</p>
        <Link className="mt-5 inline-flex rounded-lg bg-[#1d3557] px-4 py-2.5 text-sm font-semibold text-white" href={`/login?next=${encodeURIComponent(pathname || '/')}`}>Go to login</Link>
      </section>
    </main>;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <main className="grid min-h-screen place-items-center bg-slate-50 px-5 text-slate-900">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
        <h1 className="text-xl font-semibold">You don’t have access to this page</h1>
        <p className="mt-2 text-sm text-slate-600">Your {roleName(user.role)} account cannot access this workspace.</p>
        <Link className="mt-5 inline-flex rounded-lg bg-[#1d3557] px-4 py-2.5 text-sm font-semibold text-white" href="/">Return to dashboard</Link>
      </section>
    </main>;
  }

  return <div className="min-h-screen bg-[#f5f7fa] text-[#172033]">
    <header className="border-b border-[#e4e9f0] bg-white print:hidden">
      <div className="mx-auto flex min-h-[72px] max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 md:px-8">
        <Link className="flex items-center gap-3 font-semibold text-[#101d35]" href="/">
          <span className="grid size-9 place-items-center rounded-lg bg-[#1d3557] text-white">4</span>
          <span>4ARKS <span className="font-normal text-slate-500">Asset Tracking</span></span>
        </Link>
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block"><p className="text-sm font-medium">{user.name}</p><p className="text-xs text-slate-500">{roleName(user.role)}</p></div>
          <button onClick={() => void logout()} disabled={loggingOut} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60">{loggingOut ? 'Logging out…' : 'Log out'}</button>
        </div>
      </div>
      <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-5 pb-3 md:px-8">
        {navigation.filter(item => !item.roles || item.roles.includes(user.role)).map(item => {
          const active = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${active ? 'bg-blue-50 text-blue-800' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>{item.label}</Link>;
        })}
      </nav>
    </header>
    {logoutError && <div role="alert" className="mx-auto mt-4 max-w-7xl px-5 text-sm text-red-700 md:px-8">{logoutError}</div>}
    {children}
  </div>;
}
