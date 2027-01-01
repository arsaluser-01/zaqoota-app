import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { prepareMenuFiles, validateMenuFiles } from '../../lib/menuImportFiles';
import { matchingDishNames, menuImportLimits, normalizedDishName, type ExtractedDish } from '../../../supabase/functions/_shared/menuImport';

import { formatPrice } from '../../lib/currency';
import { extractionReviewDemo, extractionReviewFlags, parseOwnerExtraction } from '../../lib/ownerMenuImportReview';
import { parseStructuredImportReceipt, structuredImportAttempt, structuredImportRejection, type StructuredImportAttempt } from '../../lib/structuredImportCommit';
import { withTableConnectionDeadline } from '../../lib/tableConnectionDeadline';

type Row = Omit<ExtractedDish, 'price'> & { id: string; group: string; price: string; selected: boolean };
type Approved = { category: string; name: string; description: string | null; price: number; currency: 'PKR'; dietary: string | null };
type Summary = { imported: number; skipped: number };
const control = 'min-h-11 w-full min-w-0 rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm';
const button = 'min-h-11 rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold disabled:opacity-50';
const importReceiptTimeoutMs = 25_000;
type ImportAvailability = 'checking' | 'ready' | 'demo' | 'disabled' | 'unknown';
const availabilityCopy: Record<ImportAvailability, string> = {
  checking: 'Checking availability…',
  ready: 'PDF and photo import is available.',
  demo: 'PDF and photo import is in demo mode.',
  disabled: 'AI menu import is disabled for now. You can still use Structured menu import.',
  unknown: 'Could not check PDF and photo import. Retry or use Structured menu import.',
};

export function readImportAvailability(data: unknown, error: unknown): Exclude<ImportAvailability, 'checking'> {
  if (error || !data || typeof data !== 'object') return 'unknown';
  const { enabled, mocked } = data as Record<string, unknown>;
  if (typeof enabled !== 'boolean' || typeof mocked !== 'boolean') return 'unknown';
  return enabled ? (mocked ? 'demo' : 'ready') : 'disabled';
}
const blank = { category: null, name: '', description: null, price: '', currency: 'PKR', dietary: null, warning: null };
const errors: Record<string, string> = {
  invalid_upload: 'The menu exceeds the page, image, or text limits.',
  limit: 'The daily extraction limit has been reached. Try again tomorrow.',
  duplicate: 'This menu is processing or failed earlier today. Wait, or use a clearer copy.',
  disabled: 'AI menu import is disabled.',
  provider: 'Extraction failed. Try a clearer copy or add the dishes manually.',
};

function toRow(dish: ExtractedDish, used: Set<string>): Row {
  const currency = dish.currency?.toUpperCase() ?? null;
  return { ...dish, currency, id: crypto.randomUUID(), group: dish.category || 'Uncategorized',
    price: dish.price === null ? '' : String(dish.price),
    selected: Boolean(dish.category && dish.price !== null && currency === 'PKR' && !dish.warning && !used.has(normalizedDishName(dish.name))) };
}

function approved(row: Row): Approved | null {
  const name = row.name.trim(), category = row.category?.trim(), amount = row.price.trim();
  const price = Number(amount);
  if (!name || !category || row.currency?.trim().toUpperCase() !== 'PKR' ||
    !/^\d+(\.\d{1,2})?$/.test(amount) || price > 10000000) return null;
  return { category, name, price, currency: 'PKR', description: row.description?.trim() || null, dietary: row.dietary?.trim() || null };
}

export function OwnerMenuImport({ restaurantId, existing, categories, onImported }: {
  restaurantId: string; existing: { name: string }[]; categories: { name: string }[]; onImported: () => void;
}) {
  const [availability, setAvailability] = useState<ImportAvailability>('checking');
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0);
  const availabilityStatus = useRef<HTMLParagraphElement>(null);
  const mocked = availability === 'demo';
  const [sample, setSample] = useState(false);
  const [sourceChecked, setSourceChecked] = useState(false);
  const categoryListId = useId();
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [progress, setProgress] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmation, setConfirmation] = useState<{ id: string; rows: Approved[] } | null>(null);
  const [needsReceipt, setNeedsReceipt] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef<StructuredImportAttempt | null>(null);
  const saving = useRef(false);
  const saveWait = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const fileSelection = useRef(0);
  const matching = useMemo(() => matchingDishNames(rows ?? [], existing), [rows, existing]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; saveWait.current?.abort(); };
  }, []);

  useEffect(() => {
    setAvailability('checking');
    const api = supabase;
    if (!api) {
      setAvailability('disabled');
      return;
    }
    const request = new AbortController();
    void withTableConnectionDeadline(signal =>
      api.functions.invoke('menu-import', { body: { action: 'status', restaurant: restaurantId }, signal }),
    request.signal).then(({ data, error }) => {
      if (!request.signal.aborted) setAvailability(readImportAvailability(data, error));
    }).catch(() => {
      if (!request.signal.aborted) setAvailability('unknown');
    });
    return () => request.abort();
  }, [restaurantId, availabilityAttempt]);

  async function choose(candidate: File[]) {
    const selection = ++fileSelection.current;
    setFiles([]);
    setNotice('');
    try {
      await validateMenuFiles(candidate);
      if (selection === fileSelection.current) setFiles(candidate);
    } catch (error) {
      if (selection === fileSelection.current) setNotice(error instanceof Error ? error.message : 'Invalid menu file.');
    }
  }

  async function extract() {
    if (!supabase || availability !== 'ready' || !files.length || progress) return;
    setNotice('');
    setProgress('Preparing menu…');
    try {
      const pages = await prepareMenuFiles(files, (index, total) => setProgress('Preparing page ' + index + ' of ' + total + '…'));
      setProgress('Extracting dishes…');
      const { data, error } = await supabase.functions.invoke('menu-import', { body: { action: 'extract', restaurant: restaurantId, pages } });
      if (error) {
        const payload = error.context instanceof Response ? await error.context.json().catch(() => null) : null;
        setNotice(errors[payload?.error] || 'Could not extract the menu. Try again.');
        return;
      }
      const { items: dishes, mocked: demoResponse } = parseOwnerExtraction(data);
      setSample(demoResponse);
      if (dishes.length) {
        setFiles([]);
        if (input.current) input.current.value = '';
      }
      const duplicates = matchingDishNames(dishes, existing);
      if (dishes.length) setRows(dishes.map(dish => toRow(dish, duplicates)));
      if (!dishes.length) setNotice('No dishes were found. Add a dish or try another menu.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not read the menu.');
    } finally { setProgress(''); }
  }

  function edit(id: string, changes: Partial<Row>) {
    setRows(previous => previous?.map(row => row.id === id ? { ...row, ...changes } : row) ?? []);
  }

  function confirm() {
    if (mocked || sample) return;
    const selected = rows?.filter(row => row.selected).map(approved) ?? [];
    if (!selected.length || selected.some(row => row === null)) {
      setNotice('Select at least one dish and enter its name, category and valid PKR price.');
      return;
    }
    setNotice('');
    const payload = selected.filter((row): row is Approved => row !== null);
    const attempt = structuredImportAttempt(pending.current, restaurantId, payload);
    pending.current = attempt;
    setSourceChecked(false);
    setConfirmation({ id: attempt.id, rows: payload });
  }

  async function save() {
    const client = supabase;
    if (!client || mocked || sample || !confirmation || !sourceChecked || progress || saving.current) return;
    saving.current = true;
    const request = new AbortController();
    saveWait.current = request;
    setNotice('');
    setProgress('Saving approved dishes…');
    try {
      const { data, error } = await withTableConnectionDeadline(
        async signal => await client.rpc('commit_menu_import', {
          p_restaurant: restaurantId, p_request: confirmation.id, p_rows: confirmation.rows,
        }).abortSignal(signal),
        request.signal,
        importReceiptTimeoutMs,
      );
      if (!mounted.current || request.signal.aborted) return;
      if (error) throw error;
      const receipt = parseStructuredImportReceipt(data, confirmation.rows.length);
      if (!receipt) throw new Error('Invalid import receipt');
      pending.current = null;
      setNeedsReceipt(false);
      setRows(null);
      setConfirmation(null);
      setSummary(receipt);
      onImported();
    } catch (error) {
      if (!mounted.current || request.signal.aborted) return;
      const rejection = structuredImportRejection(error, needsReceipt);
      if (rejection) {
        pending.current = null;
        setConfirmation(null);
        setSourceChecked(false);
        setNotice(rejection === 'access'
          ? 'The import was rejected. Sign in as this restaurant’s owner before trying again.'
          : 'The import was rejected. Your selection was kept. Review the dishes before trying again.');
      } else {
        setNeedsReceipt(true);
        setNotice('The save was not confirmed. Keep this page open and check the same import before starting another.');
      }
    } finally {
      saving.current = false;
      saveWait.current = null;
      if (mounted.current && !request.signal.aborted) setProgress('');
    }
  }

  const groups = new Map<string, Row[]>();
  for (const row of rows ?? []) groups.set(row.group, [...(groups.get(row.group) ?? []), row]);

  const includedCount = rows?.filter(row => row.selected).length ?? 0;
  const flaggedCount = rows?.filter(row => extractionReviewFlags(row, matching.has(normalizedDishName(row.name))).length).length ?? 0;

  return <section className="space-y-4 rounded-3xl border border-paper-border bg-white p-4 sm:p-6 dark:border-night-border dark:bg-night-panel">
    <h2 className="text-xl font-bold">PDF and photo menu import</h2>
    {mocked && <p className="rounded-xl border border-amber-500/50 p-3 text-sm font-semibold">Demo mode: file extraction is not active here. Try an unsavable sample to see the review workflow. To import a real menu without AI, use Structured menu import.</p>}
    <p ref={availabilityStatus} tabIndex={-1} role="status" className="text-sm">{availabilityCopy[availability]}</p>
    {availability === 'unknown' && <button type="button" className={button} onClick={() => {
      availabilityStatus.current?.focus();
      setAvailability('checking');
      setAvailabilityAttempt(value => value + 1);
    }}>Retry availability check</button>}
    {mocked && !rows && <button type="button" className={button} onClick={() => {
      setRows(extractionReviewDemo.map(dish => toRow(dish, new Set())));
      setSample(true);
      setNotice('');
    }}>Preview sample rows</button>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {progress && <p role="status" aria-live="polite">{progress}</p>}
    {summary && <div className="space-y-2">
      <p role="status">{summary.imported} dishes saved as unavailable; {summary.skipped} duplicates skipped.</p>
      <button className={button} onClick={() => { setSummary(null); setNotice(''); }}>Import another menu</button>
    </div>}
    {availability === 'ready' && !rows && !summary && <div className="space-y-3">
      <p className="text-sm">Choose one PDF or up to four JPEG, PNG or WebP photos. PDFs can contain up to four pages. Limit 12 MB per file and 24 MB total.</p>
      <p className="text-sm">Extraction can miss or misread text, especially on scans or photos. Only basic dish fields are drafted; use structured JSON for bilingual fields, sizes and add-ons.</p>
      <div className="rounded-xl border border-dashed border-current/25 p-3" onDragOver={event => event.preventDefault()}
        onDrop={event => { event.preventDefault(); if (!progress) void choose(Array.from(event.dataTransfer.files)); }}>
        <label className="block space-y-2 text-sm font-semibold">
          <span>Choose or drop menu files</span>
          <input ref={input} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={Boolean(progress)}
            className={control} onChange={event => void choose(Array.from(event.target.files ?? []))} />
        </label>
      </div>
      {files.length > 0 && <ul aria-label="Selected menu files" className="space-y-1 text-sm">{files.map((file, index) => <li key={index} className="break-all">{file.name}</li>)}</ul>}
      <button className={button} disabled={!files.length || Boolean(progress)} onClick={() => void extract()}>Extract menu</button>
    </div>}
    {rows && <div className="space-y-4">
      <h3 className="font-bold">{sample ? 'Review sample dishes' : 'Review extracted dishes'}</h3>
      <p role="status" className="text-sm"><strong>{includedCount} of {rows.length} selected</strong> · {flaggedCount} with issues to check.</p>
      {sample && <p className="text-sm font-semibold">These are sample rows, not extracted facts. They cannot be imported.</p>}
      <p className="text-sm">Check the source menu and select the dishes you want to save. Resolve unclear prices and categories first. A row without flags still needs a source check; no confidence score is provided. New dishes stay unavailable until you enable them in the menu editor.</p>
      <datalist id={categoryListId}>{categories.map(category => <option key={category.name} value={category.name} />)}</datalist>
      <fieldset className="space-y-4" disabled={Boolean(confirmation || progress)}>
        <legend className="sr-only">Extracted dishes</legend>
        {[...groups].map(([group, dishes]) => <section key={group} className="space-y-2">
          <h4 className="break-words font-semibold">{group}</h4>
          {dishes.map(row => {
            const flags = extractionReviewFlags(row, matching.has(normalizedDishName(row.name)));
            const inputField = (label: string, field: 'name' | 'category' | 'price' | 'currency', maxLength: number) => (
              <label className="min-w-0 space-y-1 text-sm"><span>{label}</span><input className={control} maxLength={maxLength}
                inputMode={field === 'price' ? 'decimal' : undefined} list={field === 'category' ? categoryListId : undefined}
                value={row[field] ?? ''} onChange={event => edit(row.id, { [field]: event.target.value })} /></label>
            );
            return <fieldset key={row.id} className="min-w-0 space-y-2 rounded-xl border border-current/20 px-3 pb-3">
              <legend className="max-w-full break-words px-1 text-sm font-semibold">{row.name || 'New dish'}</legend>
              <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={row.selected} onChange={event => edit(row.id, { selected: event.target.checked })} />
                Include dish
              </label>
              {flags.length > 0 && <ul aria-label="Review issues" className="list-disc space-y-1 break-words pl-5 text-sm text-amber-800 dark:text-amber-200">
                {flags.map((flag, index) => <li key={index}>{flag}</li>)}
              </ul>}
              <div className="grid gap-2 sm:grid-cols-2">
                {inputField('Dish name', 'name', 120)}{inputField('Category', 'category', 100)}
                {inputField('Price', 'price', 16)}{inputField('Currency (PKR)', 'currency', 12)}
              </div>
              <label className="block space-y-1 text-sm"><span>Description</span><textarea className={control} maxLength={1000} value={row.description ?? ''}
                onChange={event => edit(row.id, { description: event.target.value })} /></label>
              <label className="block space-y-1 text-sm"><span>Dietary information stated on the menu</span><input className={control} maxLength={240}
                value={row.dietary ?? ''} onChange={event => edit(row.id, { dietary: event.target.value })} /></label>
              <button className={button} onClick={() => setRows(current => current?.filter(item => item.id !== row.id) ?? [])}>Remove dish</button>
            </fieldset>;
          })}
        </section>)}
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={rows.length >= menuImportLimits.items} onClick={() => setRows([...rows,
            { ...blank, id: crypto.randomUUID(), group: 'Added manually', selected: true }])}>Add dish</button>
          {!sample && <button type="button" className={button} disabled={!includedCount} onClick={confirm}>Review selected dishes</button>}
          <button className={button} onClick={() => { setRows(null); setSample(false); setNotice(''); }}>Start over</button>
        </div>
      </fieldset>
      {confirmation && <div className="space-y-2 border-t border-current/20 pt-3">
        <h4 className="font-bold">Confirm {confirmation.rows.length} selected dishes</h4>
        <ul className="max-h-48 space-y-1 overflow-auto rounded-xl border border-current/20 p-3 text-sm">
          {confirmation.rows.map((row, index) => <li key={index} className="break-words">{row.name} · {row.category} · {formatPrice(row.price)}</li>)}
        </ul>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={sourceChecked} disabled={Boolean(progress) || needsReceipt} onChange={event => setSourceChecked(event.target.checked)} />I checked the selected dishes and prices against the original menu.</label>
        <p className="text-sm">Approved dishes will be saved as unavailable until you enable them.</p>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={Boolean(progress) || !sourceChecked} onClick={() => void save()}>{needsReceipt ? 'Check the same import' : 'Import approved dishes'}</button>
          <button className={button} disabled={Boolean(progress) || needsReceipt} onClick={() => { setConfirmation(null); setNotice(''); }}>Back to review</button>
        </div>
      </div>}
    </div>}
  </section>;
}
