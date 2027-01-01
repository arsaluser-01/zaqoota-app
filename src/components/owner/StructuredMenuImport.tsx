import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatPrice } from '../../lib/currency';
import { parseStructuredImportReceipt, structuredImportAttempt, structuredImportRejection, type StructuredImportAttempt } from '../../lib/structuredImportCommit';
import { withTableConnectionDeadline } from '../../lib/tableConnectionDeadline';
import { parseStructuredMenu, structuredMenuInstructions, structuredMenuTemplate, type StructuredDishRow } from '../../lib/structuredMenuImport';

const control = 'min-h-11 w-full rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm';
const button = 'min-h-11 rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold disabled:opacity-50';
const normalized = (value: string) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
const importReceiptTimeoutMs = 25_000;

export function StructuredMenuImport({ restaurantId, existing, onImported }: {
  restaurantId: string; existing: { name: string }[]; onImported: () => void;
}) {
  const [source, setSource] = useState('');
  const [rows, setRows] = useState<StructuredDishRow[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [needsReceipt, setNeedsReceipt] = useState(false);
  const [sourceChecked, setSourceChecked] = useState(false);
  const [notice, setNotice] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef<{ attempt: StructuredImportAttempt; payload: StructuredDishRow[] } | null>(null);
  const active = useRef(false);
  const saveWait = useRef<AbortController | null>(null);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; saveWait.current?.abort(); };
  }, []);
  const saving = useRef(false);
  const fileRead = useRef(0);
  const duplicates = useMemo(() => new Set(existing.map(item => normalized(item.name))), [existing]);

  function read(value: string) {
    if (pending.current) return;
    setNotice('');
    setSource(value);
    setSourceChecked(false);
    try {
      if (new TextEncoder().encode(value).byteLength > 220000) throw new Error('Menu JSON must be 220 KB or smaller.');
      let json: unknown;
      try { json = JSON.parse(value); } catch { throw new Error('This is not valid JSON. Check the text or try the official template.'); }
      const parsed = parseStructuredMenu(json);
      setRows(parsed);
      setSelected(new Set(parsed.flatMap((row, index) => duplicates.has(normalized(row.name)) ? [] : [index])));
      if (parsed.some(row => duplicates.has(normalized(row.name)))) setNotice('Possible duplicates are unchecked. Review names before saving.');
    } catch (error) {
      setRows(null);
      setNotice(error instanceof Error ? error.message : 'Could not read this menu JSON.');
    }
  }

  async function save() {
    const client = supabase;
    if (!client || !rows || !selected.size || !sourceChecked || saving.current) return;
    saving.current = true;
    const request = new AbortController();
    saveWait.current = request;
    setBusy(true); setNotice('Saving the approved menu…');
    const recovering = pending.current !== null;
    try {
      if (!pending.current) {
        const payload = rows.filter((_, index) => selected.has(index));
        pending.current = { attempt: structuredImportAttempt(null, restaurantId, payload), payload };
      }
      const { attempt, payload } = pending.current;
      const { data, error } = await withTableConnectionDeadline(
        async signal => await client.rpc('commit_menu_import', {
          p_restaurant: restaurantId, p_request: attempt.id, p_rows: payload,
        }).abortSignal(signal),
        request.signal,
        importReceiptTimeoutMs,
      );
      if (!active.current || request.signal.aborted) return;
      if (error) throw error;
      const result = parseStructuredImportReceipt(data, payload.length);
      if (!result) throw new Error('No valid import receipt');
      pending.current = null;
      setNeedsReceipt(false);
      setNotice(`${result.imported} dishes saved as unavailable; ${result.skipped} duplicates skipped. Enable each dish after review.`);
      setRows(null); setSource(''); setSelected(new Set());
      if (input.current) input.current.value = '';
      onImported();
    } catch (error) {
      if (!active.current || request.signal.aborted) return;
      const rejection = structuredImportRejection(error, recovering);
      if (rejection || !pending.current) {
        pending.current = null;
        setNeedsReceipt(false);
        setNotice(rejection === 'access'
          ? 'The import was rejected. Sign in as this restaurant’s owner before trying again.'
          : rejection === 'review'
            ? 'The import was rejected. Your selection was kept. Review the JSON before trying again.'
            : 'The import could not start on this device. Nothing was sent.');
      } else {
        setNeedsReceipt(true);
        setNotice('The save was not confirmed. Check this same import before editing or starting another one.');
      }
    } finally {
      saving.current = false;
      saveWait.current = null;
      if (active.current && !request.signal.aborted) setBusy(false);
    }
  }

  const duplicateCount = rows?.filter(row => duplicates.has(normalized(row.name))).length ?? 0;
  const templateJson = JSON.stringify(structuredMenuTemplate, null, 2);
  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([templateJson], { type: 'application/json' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'zaqoota-menu-template.json'; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <section className="space-y-4 rounded-3xl border border-paper-border bg-white p-4 sm:p-6 dark:border-night-border dark:bg-night-panel">
    <div><h2 className="text-xl font-bold">Structured menu import</h2><p className="mt-1 text-sm">Import version 1 JSON with bilingual names and descriptions, PKR prices, sizes and add-ons. This workflow does not call an AI service. Saved dishes remain unavailable until enabled.</p></div>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={button} onClick={downloadTemplate}>Download official JSON template</button>
      <button type="button" className={button} onClick={async () => {
        try {
          if (!navigator.clipboard) throw new Error();
          await navigator.clipboard.writeText(structuredMenuInstructions);
          setNotice('Restaurant menu instructions copied.');
        } catch { setNotice('Copy is unavailable in this browser; open the instructions below and select the text.'); }
      }}>Copy restaurant AI instructions</button>
    </div>
    <details className="rounded-xl border border-current/20 p-3"><summary className="cursor-pointer text-sm font-semibold">Restaurant-facing AI instructions</summary><p className="mt-3 whitespace-pre-wrap text-sm">{structuredMenuInstructions}</p></details>
    {!rows && <div className="space-y-2">
      <label className="block space-y-1 text-sm font-semibold">Choose a JSON file
        <input ref={input} type="file" accept=".json,application/json" className={control} disabled={busy} onChange={event => {
          const file = event.target.files?.[0]; if (!file) return;
          const request = ++fileRead.current;
          if (file.size > 220000) { setNotice('Menu JSON must be 220 KB or smaller.'); return; }
          void file.text().then(value => {
            if (request === fileRead.current) read(value);
          }).catch(() => {
            if (request === fileRead.current) setNotice('Could not read the selected file.');
          });
        }} />
      </label>
      <label className="block space-y-1 text-sm font-semibold">Or paste menu JSON
        <textarea className={control + ' min-h-36 font-mono'} maxLength={220000} value={source} disabled={busy} placeholder="Paste the reviewed template JSON here" onChange={event => { fileRead.current++; setSource(event.target.value); setRows(null); }} />
      </label>
      <button type="button" className={button} disabled={!source.trim() || busy} onClick={() => { fileRead.current++; read(source); }}>Validate and preview</button>
    </div>}
    {rows && <div className="space-y-3">
      <div>
        <h3 className="font-bold">Review {rows.length} {rows.length === 1 ? 'dish' : 'dishes'}</h3>
        <p className="text-sm">Format checks passed. Compare the dish details to the original menu; this does not verify accuracy.</p>
        <p role="status" className="mt-1 text-sm"><strong>{selected.size} of {rows.length} selected</strong>{duplicateCount > 0 && <> · {duplicateCount} possible existing {duplicateCount === 1 ? 'duplicate' : 'duplicates'}</>}</p>
      </div>
      <ol className="space-y-2">
        {rows.map((row, index) => <li key={index} className="min-w-0 break-words rounded-xl border border-current/20 p-3">
          <label className="flex min-h-11 min-w-0 items-start gap-3">
            <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={selected.has(index)} disabled={busy || needsReceipt} onChange={event => {
              if (pending.current) return;
              const checked = event.target.checked;
              setSourceChecked(false);
              setSelected(previous => {
                const next = new Set(previous); checked ? next.add(index) : next.delete(index); return next;
              });
            }} />
            <span className="min-w-0 flex-1"><strong className="block">{index + 1}. {row.name}</strong>
              {row.name_ur && <bdi lang="ur" dir="rtl" className="block">{row.name_ur}</bdi>}
              <span className="block text-xs text-ink-muted dark:text-cream-muted">{row.category}{row.category_ur && <> · <bdi lang="ur" dir="rtl">{row.category_ur}</bdi></>} · Base price {formatPrice(row.price)}</span>
              {duplicates.has(normalized(row.name)) && <span className="block text-xs text-amber-700 dark:text-amber-300">Possible existing duplicate. Existing dishes are preserved.</span>}
            </span>
          </label>
          {(row.description || row.description_ur || row.dietary || row.order_options.length > 0) && <details className="mt-2 border-t border-current/15 pt-2">
            <summary className="min-h-10 cursor-pointer content-center text-sm font-semibold">Details and choices{row.order_options.length > 0 && <> ({row.order_options.length} groups)</>}</summary>
            {row.description && <p className="text-sm">{row.description}</p>}
            {row.description_ur && <p className="text-sm"><bdi lang="ur" dir="rtl">{row.description_ur}</bdi></p>}
            {row.dietary && <p className="text-sm">Dietary information: {row.dietary}</p>}
            {row.order_options.map(group => <div key={group.id} className="mt-2 rounded-lg border border-current/15 p-2 text-sm">
              <strong>{group.name}</strong>{group.name_ur && <> · <bdi lang="ur" dir="rtl">{group.name_ur}</bdi></>}
              <p className="text-xs">{group.kind === 'size' ? 'Required · choose one size' : `${group.required ? 'Required' : 'Optional'} · up to ${group.max_select} selections`}</p>
              <ul className="list-disc pl-4">{group.choices.map(choice => <li key={choice.id}>
                {choice.name}{choice.name_ur && <> · <bdi lang="ur" dir="rtl">{choice.name_ur}</bdi></>}
                {group.kind === 'size' && typeof choice.price_override === 'number'
                  ? <> · {formatPrice(choice.price_override)} total</>
                  : <> · +{formatPrice(choice.price_adjustment ?? 0)}</>}
              </li>)}</ul>
            </div>)}
          </details>}
        </li>)}
      </ol>
      {needsReceipt && <p className="text-sm">Keep this page open to check the pending import. The reviewed rows stay locked until its receipt is confirmed.</p>}
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={sourceChecked} disabled={!selected.size || busy || needsReceipt} onChange={event => { if (!pending.current) setSourceChecked(event.target.checked); }} />I checked the selected dishes, prices and options against the original menu.</label>
      <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={!selected.size || !sourceChecked} aria-disabled={busy} onClick={() => void save()}>{needsReceipt ? 'Check the same import' : `Approve and save ${selected.size} ${selected.size === 1 ? 'dish' : 'dishes'}`}</button>
        <button type="button" className={button} disabled={busy || needsReceipt} onClick={() => { if (!pending.current) { setRows(null); setNotice(''); } }}>Edit JSON</button></div>
    </div>}
    {notice && <p role="status" aria-live="polite" aria-atomic="true" className="text-sm">{notice}</p>}
  </section>;
}
