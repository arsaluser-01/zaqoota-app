import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { prepareMenuFiles, validateMenuFiles } from '../../lib/menuImportFiles';
import { matchingDishNames, menuImportLimits, normalizedDishName, parseExtraction, type ExtractedDish } from '../../../supabase/functions/_shared/menuImport';

type Row = Omit<ExtractedDish, 'price'> & { id: string; group: string; price: string; selected: boolean };
type Approved = { category: string; name: string; description: string | null; price: number; currency: 'PKR'; dietary: string | null };
type Summary = { imported: number; skipped: number; categories: number };
const control = 'min-h-11 w-full min-w-0 rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm';
const button = 'min-h-11 rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold disabled:opacity-50';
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
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [mocked, setMocked] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [progress, setProgress] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmation, setConfirmation] = useState<{ id: string; rows: Approved[] } | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);
  const fileSelection = useRef(0);
  const matching = useMemo(() => matchingDishNames(rows ?? [], existing), [rows, existing]);

  useEffect(() => {
    mounted.current = true;
    const api = supabase;
    if (!api) {
      setEnabled(false);
      return () => { mounted.current = false; };
    }
    let active = true;
    void api.functions.invoke('menu-import', { body: { action: 'status', restaurant: restaurantId } }).then(({ data }) => {
      if (active) { setEnabled(data?.enabled === true); setMocked(data?.mocked === true); }
    }).catch(() => { if (active) setEnabled(false); });
    return () => { active = false; mounted.current = false; };
  }, [restaurantId]);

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
    if (!supabase || !files.length || progress) return;
    setNotice('');
    setProgress('Preparing menu…');
    try {
      const pages = await prepareMenuFiles(files, (index, total) => setProgress('Preparing page ' + index + ' of ' + total + '…'));
      setFiles([]);
      if (input.current) input.current.value = '';
      setProgress('Extracting dishes…');
      const { data, error } = await supabase.functions.invoke('menu-import', { body: { action: 'extract', restaurant: restaurantId, pages } });
      if (error) {
        const payload = error.context instanceof Response ? await error.context.json().catch(() => null) : null;
        setNotice(errors[payload?.error] || 'Could not extract the menu. Try again.');
        return;
      }
      const dishes = parseExtraction(data);
      const duplicates = matchingDishNames(dishes, existing);
      setRows(dishes.map(dish => toRow(dish, duplicates)));
      if (!dishes.length) setNotice('No dishes were found. Add a dish or try another menu.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not read the menu.');
    } finally { setProgress(''); }
  }

  function edit(id: string, changes: Partial<Row>) {
    setRows(previous => previous?.map(row => row.id === id ? { ...row, ...changes } : row) ?? []);
  }

  function confirm() {
    const selected = rows?.filter(row => row.selected).map(approved) ?? [];
    if (!selected.length || selected.some(row => row === null)) {
      setNotice('Select at least one dish and enter its name, category and valid PKR price.');
      return;
    }
    setNotice('');
    setConfirmation({ id: crypto.randomUUID(), rows: selected as Approved[] });
  }

  async function save() {
    if (!supabase || !confirmation || progress) return;
    setNotice('');
    setProgress('Saving approved dishes…');
    try {
      const { data, error } = await supabase.rpc('commit_menu_import', {
        p_restaurant: restaurantId, p_request: confirmation.id, p_rows: confirmation.rows,
      });
      if (error) throw error;
      setRows(null);
      setConfirmation(null);
      setSummary(data);
      if (mounted.current) onImported();
    } catch {
      setNotice('The import could not be confirmed. Retry to check the same import safely.');
    } finally { setProgress(''); }
  }

  const groups = new Map<string, Row[]>();
  for (const row of rows ?? []) groups.set(row.group, [...(groups.get(row.group) ?? []), row]);

  return <section className="space-y-4 rounded-3xl border border-[#E6E2D8] bg-white p-4 sm:p-6 dark:border-[#2F3B32] dark:bg-[#1A201B]">
    <h2 className="text-xl font-bold">AI Menu Import</h2>
    {mocked && <p className="text-sm font-semibold">Mock AI provider. The preview returns sample dishes regardless of the uploaded menu.</p>}
    {enabled === null && <p role="status">Checking availability…</p>}
    {enabled === false && <p>AI menu import is disabled for now.</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {progress && <p role="status" aria-live="polite">{progress}</p>}
    {summary && <div className="space-y-2">
      <p role="status">{summary.imported} dishes saved as unavailable, {summary.skipped} duplicates skipped, {summary.categories} categories added.</p>
      <button className={button} onClick={() => { setSummary(null); setNotice(''); }}>Import another menu</button>
    </div>}
    {enabled && !rows && !summary && <div className="space-y-3">
      <p className="text-sm">Choose one PDF or up to four JPEG, PNG or WebP photos. PDFs can contain up to four pages. Limit 12 MB per file and 24 MB total.</p>
      <div className="rounded-xl border border-dashed border-current/25 p-3" onDragOver={event => event.preventDefault()}
        onDrop={event => { event.preventDefault(); if (!progress) void choose(Array.from(event.dataTransfer.files)); }}>
        <label className="block space-y-2 text-sm font-semibold">
          <span>Choose or drop menu files</span>
          <input ref={input} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={Boolean(progress)}
            className={control} onChange={event => void choose(Array.from(event.target.files ?? []))} />
        </label>
      </div>
      {files.length > 0 && <p className="text-sm">{files.length} {files.length === 1 ? 'file' : 'files'} selected</p>}
      <button className={button} disabled={!files.length || Boolean(progress)} onClick={() => void extract()}>Extract menu</button>
    </div>}
    {rows && <div className="space-y-4">
      <h3 className="font-bold">Review dishes</h3>
      <p className="text-sm">Check the source menu and select the dishes you want to save. Resolve unclear prices and options first. New dishes stay unavailable until you enable them in the menu editor.</p>
      <datalist id="import-categories">{categories.map(category => <option key={category.name} value={category.name} />)}</datalist>
      <fieldset className="space-y-4" disabled={Boolean(confirmation || progress)}>
        <legend className="sr-only">Extracted dishes</legend>
        {[...groups].map(([group, dishes]) => <section key={group} className="space-y-2">
          <h4 className="break-words font-semibold">{group}</h4>
          {dishes.map(row => {
            const inputField = (label: string, field: 'name' | 'category' | 'price' | 'currency', maxLength: number) => (
              <label className="min-w-0 space-y-1 text-sm"><span>{label}</span><input className={control} maxLength={maxLength}
                inputMode={field === 'price' ? 'decimal' : undefined} list={field === 'category' ? 'import-categories' : undefined}
                value={row[field] ?? ''} onChange={event => edit(row.id, { [field]: event.target.value })} /></label>
            );
            return <fieldset key={row.id} className="min-w-0 space-y-2 rounded-xl border border-current/20 px-3 pb-3">
              <legend className="max-w-full break-words px-1 text-sm font-semibold">{row.name || 'New dish'}</legend>
              <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={row.selected} onChange={event => edit(row.id, { selected: event.target.checked })} />
                Include dish
              </label>
              {matching.has(normalizedDishName(row.name)) && <p className="text-sm text-amber-800 dark:text-amber-200">Possible duplicate. Existing dishes are preserved.</p>}
              {!row.price && <p className="text-sm text-amber-800 dark:text-amber-200">Price missing or unclear.</p>}
              {row.warning && <p className="break-words text-sm text-amber-800 dark:text-amber-200">{row.warning}</p>}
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
          <button className={button} onClick={confirm}>Review selected dishes</button>
          <button className={button} onClick={() => { setRows(null); setNotice(''); }}>Start over</button>
        </div>
      </fieldset>
      {confirmation && <div className="space-y-2 border-t border-current/20 pt-3">
        <p>Save {confirmation.rows.length} selected dishes as unavailable?</p>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={Boolean(progress)} onClick={() => void save()}>Import approved dishes</button>
          <button className={button} disabled={Boolean(progress)} onClick={() => { setConfirmation(null); setNotice(''); }}>Back to review</button>
        </div>
      </div>}
    </div>}
  </section>;
}
