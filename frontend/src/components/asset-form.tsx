'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiJson, apiRequest, type Asset, type AssetStatus, type SessionUser } from '@/lib/api';

type Department = { id: string; name: string };
type AssetFormValues = { name: string; category: string; purchaseDate: string; cost: string; departmentId: string; room: string; status: AssetStatus };
const statuses: AssetStatus[] = ['AVAILABLE', 'ALLOTTED', 'MAINTENANCE', 'RETIRED'];
const statusText: Record<AssetStatus, string> = { AVAILABLE: 'Available', ALLOTTED: 'Allotted', MAINTENANCE: 'Maintenance', RETIRED: 'Retired' };

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function valuesFromAsset(asset: Asset): AssetFormValues {
  return {
    name: asset.name,
    category: asset.category,
    purchaseDate: asset.purchaseDate?.slice(0, 10) ?? '',
    cost: asset.cost === null ? '' : String(asset.cost),
    departmentId: asset.departmentId ?? '',
    room: asset.room ?? '',
    status: asset.status,
  };
}

export function AssetForm({ assetId }: { assetId?: string }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [form, setForm] = useState<AssetFormValues>({ name: '', category: '', purchaseDate: today(), cost: '', departmentId: '', room: '', status: 'AVAILABLE' });
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadFailed(false);
      setError('');
      try {
        const [{ user: currentUser }, lookup, assetResult] = await Promise.all([
          apiRequest<{ user: SessionUser }>('/auth/me'),
          apiRequest<{ departments: Department[] }>('/allotments/lookups'),
          assetId ? apiRequest<{ asset: Asset }>(`/assets/${encodeURIComponent(assetId)}`) : Promise.resolve(null),
        ]);
        if (!active) return;
        setUser(currentUser);
        setDepartments(lookup.departments);
        if (assetResult) {
          setAsset(assetResult.asset);
          setForm(valuesFromAsset(assetResult.asset));
        } else if (currentUser.role === 'DEPARTMENT_HEAD') {
          setForm({ ...valuesFromAssetEmpty(), departmentId: currentUser.departmentId ?? '' });
        }
      } catch (reason) {
        if (active) {
          setLoadFailed(true);
          setError(reason instanceof Error ? reason.message : 'Unable to load the asset form.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [assetId, refreshKey]);

  function valuesFromAssetEmpty(): AssetFormValues {
    return { name: '', category: '', purchaseDate: today(), cost: '', departmentId: '', room: '', status: 'AVAILABLE' };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');

    const name = form.name.trim();
    const category = form.category.trim();
    const departmentId = user?.role === 'DEPARTMENT_HEAD' ? user.departmentId ?? '' : form.departmentId;
    if (!name) { setError('Asset name is required.'); return; }
    if (!category) { setError('Category is required.'); return; }
    if (!form.purchaseDate) { setError('Purchase date is required.'); return; }
    if (form.cost === '') { setError('Cost is required.'); return; }
    const cost = Number(form.cost);
    if (!Number.isFinite(cost) || cost < 0) { setError('Cost must be a valid non-negative number.'); return; }
    if (!assetId && !departmentId) { setError('Select a department.'); return; }

    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        name, category,
        purchaseDate: form.purchaseDate,
        cost,
        room: form.room.trim() || null,
        ...(!assetId ? { departmentId } : { status: form.status }),
      };
      const result = assetId
        ? await apiJson<{ asset: Asset }>(`/assets/${encodeURIComponent(assetId)}`, body, 'PUT')
        : await apiJson<{ asset: Asset }>('/assets', body);
      setAsset(result.asset);
      setForm(valuesFromAsset(result.asset));
      setSuccess(assetId ? 'Asset changes saved.' : 'Asset created successfully.');
      if (!assetId) router.replace(`/assets/${result.asset.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save this asset.');
    } finally {
      setSaving(false);
    }
  }

  const control = 'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-100';
  const departmentName = asset?.department?.name ?? departments.find(item => item.id === form.departmentId)?.name;
  const backHref = assetId ? `/assets/${assetId}` : '/assets';

  return <main className="mx-auto max-w-4xl px-5 py-8 md:px-8 md:py-10">
    <Link href={backHref} className="text-sm font-medium text-blue-800">← {assetId ? 'Asset details' : 'Asset inventory'}</Link>
    <div className="mt-4"><p className="text-xs font-semibold uppercase tracking-[.14em] text-blue-700">Asset record</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#101d35]">{assetId ? `Edit ${asset?.assetCode ?? 'asset'}` : 'Add asset'}</h1><p className="mt-2 text-sm text-slate-600">{assetId ? 'Update asset details. Department moves must use the transfer workflow so the history remains complete.' : 'Register an asset in the correct department. Its asset code and QR reference are generated by the service.'}</p></div>

    {loading ? <div role="status" className="py-16 text-center text-sm text-slate-500">Loading asset form…</div> : loadFailed ? <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"><p>{error || 'Unable to load the asset form.'}</p><div className="mt-3 flex flex-wrap gap-3"><button type="button" onClick={() => setRefreshKey(value => value + 1)} className="font-semibold underline">Try again</button><Link href={backHref} className="font-semibold underline">Go back</Link></div></div> : <form onSubmit={submit} noValidate className="mt-6 rounded-xl border border-[#e4e9f0] bg-white p-5 shadow-sm md:p-7">
      {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {success && <div role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{success}</div>}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-medium">Asset name *<input required maxLength={200} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className={control} /></label>
        <label className="text-sm font-medium">Category *<input required maxLength={100} value={form.category} onChange={event => setForm({ ...form, category: event.target.value })} className={control} /></label>
        <label className="text-sm font-medium">Purchase date *<input required type="date" value={form.purchaseDate} onChange={event => setForm({ ...form, purchaseDate: event.target.value })} className={control} /></label>
        <label className="text-sm font-medium">Cost *<input required type="number" min="0" step="0.01" value={form.cost} onChange={event => setForm({ ...form, cost: event.target.value })} className={control} placeholder="0.00" /></label>
        <label className="text-sm font-medium">Room / location<input maxLength={100} value={form.room} onChange={event => setForm({ ...form, room: event.target.value })} className={control} placeholder="Optional" /></label>
        {!assetId && user?.role === 'ADMIN' && <label className="text-sm font-medium">Department *<select required value={form.departmentId} onChange={event => setForm({ ...form, departmentId: event.target.value })} className={control}><option value="">Select department</option>{departments.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>}
        {!assetId && user?.role === 'DEPARTMENT_HEAD' && <div className="text-sm font-medium">Department<div className={`${control} text-slate-600`}>{departmentName ?? 'Your department'}</div></div>}
        {assetId && <div className="text-sm font-medium">Department<div className={`${control} text-slate-600`}>{departmentName ?? 'Unassigned'}</div><p className="mt-1 text-xs font-normal text-slate-500">Use Asset operations to transfer an asset to another department.</p></div>}
        {assetId && <label className="text-sm font-medium">Status<select value={form.status} onChange={event => setForm({ ...form, status: event.target.value as AssetStatus })} className={control}>{statuses.map(item => <option value={item} key={item}>{statusText[item]}</option>)}</select>{form.status === 'ALLOTTED' && <p className="mt-1 text-xs font-normal text-slate-500">Active allotment status is managed by asset operations.</p>}</label>}
      </div>
      {asset && <p className="mt-5 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Asset code: <span className="font-mono font-semibold">{asset.assetCode}</span>. This identifier cannot be edited.</p>}
      <div className="mt-6 flex flex-wrap gap-3"><button type="submit" disabled={saving} className="rounded-lg bg-[#1d3557] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving…' : assetId ? 'Save changes' : 'Create asset'}</button><Link href={backHref} className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700">Cancel</Link></div>
    </form>}
  </main>;
}
