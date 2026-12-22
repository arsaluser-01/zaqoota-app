import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { analyticsDraftLabel, analyticsDraftOptions, parseAnalyticsDraftLevel, draftFields, emptyPackageDraft, fromPackageVersion, parseDraftCatalog, validDraftReceipt,
  type DraftCatalog, type PackageDraftInput, type PackageVersion } from '../../lib/operatorPackageDrafts';

import { checklistMatches, packageFeatureOptions, type PackageFeature } from '../../lib/packageChecklist';

const control = 'min-h-11 w-full rounded-lg border border-current/25 bg-transparent px-3 py-2 disabled:opacity-55';
const action = 'min-h-11 rounded-lg border border-current/25 px-3 py-2 font-semibold disabled:opacity-55';
const money = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', currencyDisplay: 'code' });
const checklistOptions = packageFeatureOptions.filter(([key]) => key !== 'analytics');
const fields = [
  ['code', 'Package code', 'text', 40], ['name', 'Package name', 'text', 80], ['monthly', 'Proposed monthly price (PKR)', 'decimal', 11],
  ['setup', 'Proposed setup price (PKR)', 'decimal', 11], ['model', 'Proposed model price (PKR)', 'decimal', 11],
  ['dishes', 'Dish limit', 'numeric', 6], ['ar', 'AR model limit', 'numeric', 6],
] as const;

export default function AdminPackageBuilder({ client }: { client: SupabaseClient }) {
  const [data, setData] = useState<DraftCatalog | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'unavailable' | 'denied'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [base, setBase] = useState<PackageVersion | null>(null);
  const [input, setInput] = useState<PackageDraftInput>(emptyPackageDraft);
  const [checklist, setChecklist] = useState<PackageFeature[]>([]);
  const analyticsSelection = input.analyticsLevel ?? (base ? '' : 'none');
  const selectedFeatures = checklist.filter(key => key !== 'analytics').length;
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const inFlight = useRef(false);
  const request = useRef<string | null>(null);
  const current = useRef(false);

  useEffect(() => { current.current = true; return () => { current.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let active = true;
    setLoadState('loading');
    void (async () => {
      try {
        const { data: response, error: failure } = await client.rpc('get_operator_package_drafts').abortSignal(controller.signal);
        if (!active) return;
        if (failure?.code === '42501') { setData(null); setLoadState('denied'); return; }
        if (failure) throw failure;
        setData(parseDraftCatalog(response));
        setLoadState('ready');
      } catch {
        if (active) { setData(null); setLoadState('unavailable'); }
      } finally { clearTimeout(timer); }
    })();
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [client, attempt]);

  function choose(value: string) {
    const row = data?.latest.find(item => item.id === value) ?? null;
    setBase(row);
    setChecklist(row?.package_checklist ?? []);
    setInput(row ? fromPackageVersion(row) : emptyPackageDraft);
    setError(''); setResult(''); setConflict(false); request.current = null;
  }
  function edit(field: keyof PackageDraftInput, value: string) {
    setInput(draft => ({ ...draft, [field]: value }));
    if (!conflict) setError('');
    setResult('');
    request.current = null;
  }
  function toggleFeature(key: PackageFeature, included: boolean) {
    setChecklist(previous => included ? [...previous.filter(item => item !== key), key] : previous.filter(item => item !== key));
    if (!conflict) setError('');
    setResult('');
    request.current = null;
  }
  function reload() { setLoadState('loading'); setAttempt(value => value + 1); }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || conflict || loadState !== 'ready') return;
    setResult(''); setError('');
    const fields = draftFields({ ...input, photoLimit: input.photoLimit ?? '' });
    if ('error' in fields && fields.error) { setError(fields.error); return; }
    if (!fields.args) return;
    const args = fields.args;
    const analyticsLevel = parseAnalyticsDraftLevel(analyticsSelection);
    if (analyticsLevel === undefined) { setError('Choose a valid Analytics proposal.'); return; }
    const savedChecklist = analyticsLevel === null ? checklist : checklist.filter(key => key !== 'analytics');
    if (!base && data?.latest.some(row => row.code === args.p_code)) {
      setError('This package code already exists. Choose the package to create a new version.');
      return;
    }
    inFlight.current = true;
    setBusy(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const token = request.current ?? (request.current = crypto.randomUUID());
      const { data: receipt, error: failure } = await client.rpc('create_operator_package_draft_v4', {
        ...args, p_analytics_level: analyticsLevel, p_checklist: savedChecklist, p_base: base?.id ?? null, p_request: token,
      }).abortSignal(controller.signal);
      if (!current.current) return;
      if (failure?.code === '42501') { setData(null); setLoadState('denied'); return; }
      if (failure?.code === '40001' || failure?.code === '23505') {
        setConflict(true);
        setError('Another version exists. Your form is unchanged. Reload, then choose the latest version or a new package before saving.');
        reload();
        return;
      }
      if (failure || !validDraftReceipt(receipt) || receipt.dish_photo_limit !== args.p_photo_limit || receipt.analytics_level !== analyticsLevel || !checklistMatches(receipt.package_checklist, savedChecklist) || receipt.code !== args.p_code || receipt.version !== (base?.version ?? 0) + 1) throw failure ?? new Error('Invalid draft receipt');
      setResult('Saved ' + receipt.code + ' v' + receipt.version + ' as an unpublished draft.');
      setBase(null); setInput(emptyPackageDraft); setChecklist([]); request.current = null;
      reload();
    } catch {
      if (current.current) setError('The save was not confirmed. Retry without editing to check the same save.');
    } finally {
      clearTimeout(timer);
      inFlight.current = false;
      if (current.current) setBusy(false);
    }
  }

  return <section aria-label="Package drafts" className="space-y-3 rounded-xl border border-current/20 p-4">
    <h3 className="font-bold">Package drafts</h3>
    <p className="text-sm">Plan changes here without publishing or assigning a package. Drafts do not change restaurant access, prices, or bills.</p>
    {loadState === 'loading' && <p role="status">Loading package drafts…</p>}
    {loadState === 'unavailable' && <><p role="alert">Package drafts are unavailable. Published package tools are unaffected.</p><button type="button" className={action} onClick={reload}>Retry drafts</button></>}
    {loadState === 'denied' && <><p role="alert">Verify operator MFA before using package drafts.</p><button type="button" className={action} onClick={reload}>Retry operator check</button></>}
    {loadState !== 'denied' && <>
      {result && <p role="status">{result}</p>}
      {error && <p role="alert">{error}</p>}
    </>}
    {loadState !== 'denied' && data && <form onSubmit={event => void save(event)} noValidate className="space-y-3">
      <fieldset disabled={busy || loadState !== 'ready'} className="space-y-3">
        <legend className="font-semibold">{base ? "Draft a new version of " + base.code : "Draft a new package"}</legend>
        <label className="block text-sm">Start from latest package version
          <select className={control} value={base?.id ?? ''} onChange={event => choose(event.target.value)}>
            <option value="">New package</option>
            {base && !data.latest.some(row => row.id === base.id) && <option value={base.id} disabled>v{base.version} is no longer current</option>}
            {data.latest.map(row => <option key={row.id} value={row.id}>{row.name} ({row.code}) · v{row.version} · {row.published_at ? 'published' : 'draft'}</option>)}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map(([field, label, mode, max]) => <label key={field} className="block text-sm">{label}
            <input className={control} inputMode={mode} required maxLength={max} readOnly={field === 'code' && Boolean(base)} value={input[field]}
              onChange={event => edit(field, event.target.value)} /></label>)}
        </div>
        <fieldset className="rounded-lg border border-current/20 p-3">
          <legend className="px-1 font-semibold">Proposed package features</legend>
          <label className="my-2 block text-sm">Analytics
            <select className={control} value={analyticsSelection} onChange={event => edit('analyticsLevel', event.target.value)}>
              {base && base.analytics_level == null && <option value="">{analyticsDraftLabel(base)}</option>}
              {analyticsDraftOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          {base && <p className="text-xs">Previous Analytics proposal: {analyticsDraftLabel(base)}</p>}
          <label className="my-2 block text-sm">Proposed photos per dish (cover included)
            <select className={control} value={input.photoLimit ?? ''} onChange={event => edit('photoLimit', event.target.value)}>
              <option value="">Unset</option>
              <option value="1">1 photo · Menu proposal</option>
              <option value="3">3 photos · Service and Growth proposal</option>
            </select>
            <span className="block text-xs">For review only. This field does not enforce a photo limit.</span>
          </label>
          <p className="text-sm">Select what this version should include. These choices are saved for review and do not turn features on or off.</p>
          {base && base.package_checklist == null && <p className="mt-1 text-sm">The previous version has no checklist. Unchecked does not describe its current access.</p>}
          <div className="mt-2 grid gap-x-3 sm:grid-cols-2">
            {checklistOptions.map(([key, label]) => <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={checklist.includes(key)} onChange={event => toggleFeature(key, event.target.checked)} />
              {label}
            </label>)}
          </div>
          <p className="mt-1 text-sm" role="status">{selectedFeatures} of {checklistOptions.length} other features selected.</p>
          {base?.package_checklist != null && <dl className="mt-2 space-y-1 text-sm">
            <div><dt className="inline font-semibold">Added: </dt><dd className="inline">{checklistOptions.filter(([key]) => checklist.includes(key) && !base.package_checklist?.includes(key)).map(([, label]) => label).join(', ') || 'None'}</dd></div>
            <div><dt className="inline font-semibold">Removed: </dt><dd className="inline">{checklistOptions.filter(([key]) => !checklist.includes(key) && base.package_checklist?.includes(key)).map(([, label]) => label).join(', ') || 'None'}</dd></div>
          </dl>}
        </fieldset>
        <label className="block text-sm">Audit reason (required)
          <input className={control} required minLength={5} maxLength={500} value={input.reason} onChange={event => edit('reason', event.target.value)} />
        </label>
        {conflict && <button type="button" className={action} onClick={() => choose('')}>Start a new draft</button>}
        <button type="submit" className={action} disabled={conflict}>{busy ? 'Saving draft…' : 'Save unpublished draft'}</button>
      </fieldset>
    </form>}
    {loadState === 'ready' && data && <details className="space-y-2">
      <summary className="min-h-11 cursor-pointer pt-2">Recent draft versions</summary>
      {data.history.length === 0 && <p>No package drafts yet.</p>}
      {data.history.length > 0 && <ul className="space-y-2">{data.history.map(row => (
        <li key={row.id} className="break-words rounded-lg border border-current/20 p-3 text-sm">
          <strong>{row.name} · v{row.version} · Draft</strong>
          <p>{row.code} · {money.format(row.monthly_price_paisa / 100)}/month · {row.dish_limit} dishes · {row.ar_limit} AR</p>
          <p>Setup: {money.format(row.setup_price_paisa / 100)} · Model: {money.format(row.standard_model_price_paisa / 100)}</p>
          <p>Proposed Analytics: {analyticsDraftLabel(row)}</p>
          <p>Proposed photos per dish: {row.dish_photo_limit ?? 'Unset'}</p>
          <p>Proposed features: {row.package_checklist == null ? 'Not configured' : checklistOptions.filter(([key]) => row.package_checklist?.includes(key)).map(([, label]) => label).join(', ') || 'None selected'}</p>
          <p>Reason: {row.reason}</p>
        </li>
      ))}</ul>}
    </details>}
  </section>;
}
