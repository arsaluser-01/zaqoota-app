import { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, Search, UtensilsCrossed, X } from 'lucide-react';
import { formatPrice } from '../../lib/currency';
import { resolveDishOptionPrice } from '../../lib/dishOptions';
import { submitStaffTableOrder } from '../../lib/tableOrders';
import { tableOrderLimitNotice } from '../../lib/tableOrderLimits';
import { mergeStaffDraftLine, preferredStaffDraftTable, staffOptionChoiceDisabled, validStaffOptionSelections } from '../../lib/staffOrders';
import { summarizeStaffDraft } from '../../lib/staffOrderDraft';
import { getPosterUrl, supabase } from '../../lib/supabase';
import type { CartItem } from '../../types/cart';
import type { DishOptionGroup, DishOptionSelections } from '../../types/menu';
import { button, input } from './service';
import { scopedStaffOrderTable } from './staffWorkspace';

type AssistedCategory = { id: string; name: string; name_ur: string | null; sort_order: number };
type AssistedDish = { id: string; category_id: string; category_name: string; name: string; name_ur: string | null; description: string | null; price: number; poster_path: string | null; order_options: DishOptionGroup[] };
type AssistedBundle = { id: string; title: string; price: number; original: number; contents: { id: string; name: string; quantity: number }[] };
type AssistedCatalog = { currency: string; tables: string[]; categories: AssistedCategory[]; items: AssistedDish[]; bundles: AssistedBundle[] };
type DraftLine = { id: string; type: 'dish' | 'bundle'; name: string; quantity: number; price: number; selections: DishOptionSelections; optionLabel: string; preparationNote: string };

export default function StaffAssistedOrder({ restaurant, preferredTable = '', tableScope = '', onSubmitted }: { restaurant: string; preferredTable?: string; tableScope?: string; onSubmitted: () => void }) {
  const [catalog, setCatalog] = useState<AssistedCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [currentTable, setTable] = useState('');
  const [choice, setChoice] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [selections, setSelections] = useState<DishOptionSelections>({});
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches === true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const draftRef = useRef<HTMLDivElement>(null);
  const catalogRetryRef = useRef<HTMLButtonElement>(null);
  const catalogSearchRef = useRef<HTMLInputElement>(null);
  const catalogStatusRef = useRef<HTMLParagraphElement>(null);
  const focusedCatalogRetry = useRef(false);
  const submittedRef = useRef(false);
  const handledPreference = useRef<string | null>(null);
  const table = scopedStaffOrderTable(catalog?.tables ?? [], tableScope, currentTable);
  const tableLocked = busy || lines.length > 0;
  const limitNotice = tableOrderLimitNotice(lines);
  const canSubmit = Boolean(table && catalog?.tables.includes(table)) && !busy && !limitNotice;

  useEffect(() => {
    let active = true;
    setLoading(true);
    void (async () => {
      try {
        if (!supabase) {
          if (active) { setCatalog(null); setCatalogError('Staff ordering is unavailable.'); }
          return;
        }
        const { data, error } = await supabase.rpc('get_staff_order_catalog', { p_restaurant: restaurant });
        if (!active) return;
        if (error || !Array.isArray(data?.tables) || !Array.isArray(data?.categories) ||
          !Array.isArray(data?.items) || !Array.isArray(data?.bundles)) {
          setCatalog(null);
          setCatalogError('Could not load the menu for your assigned restaurant.');
          return;
        }
        const result = data as AssistedCatalog;
        setCatalog(result);
        setTable(current => result.tables.includes(current) ? current : result.tables[0] ?? '');
        setCatalogError('');
      } catch {
        if (active) { setCatalog(null); setCatalogError('Could not load the menu for your assigned restaurant.'); }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [restaurant, catalogAttempt]);

  useEffect(() => {
    if (loading || !focusedCatalogRetry.current) return;
    focusedCatalogRetry.current = false;
    if (!catalogError && document.activeElement === document.body) {
      (catalogSearchRef.current ?? catalogStatusRef.current)?.focus({ preventScroll: true });
    }
  }, [loading, catalogError]);

  useEffect(() => {
    if (!catalog || handledPreference.current === preferredTable) return;
    // A preference received during an active draft must not apply after it clears.
    handledPreference.current = preferredTable;
    setTable(current => preferredStaffDraftTable(catalog.tables, current, preferredTable, tableLocked));
  }, [catalog, preferredTable, tableLocked]);

  useEffect(() => {
    const media = window.matchMedia?.('(max-width: 767px)');
    if (!media) return;
    function onChange() {
      setCompact(media.matches);
      if (!media.matches) setSheetOpen(false);
    }
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const dialog = sheetRef.current;
    if (!dialog) return;
    if (sheetOpen && !dialog.open) dialog.showModal();
    if (!sheetOpen && dialog.open) dialog.close();
  }, [compact, sheetOpen]);

  const [kind, id] = choice.split(':');
  const dish = kind === 'dish' ? catalog?.items.find(item => item.id === id) : undefined;
  const bundle = kind === 'bundle' ? catalog?.bundles.find(item => item.id === id) : undefined;
  const optionGroups = useMemo(() => dish?.order_options?.filter(group => group.is_available) ?? [], [dish]);
  const optionsValid = !dish || validStaffOptionSelections(dish.order_options ?? [], selections);
  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return (catalog?.items ?? []).filter(item => (category === 'all' || String(item.category_id) === category) &&
      (!query || `${item.name} ${item.name_ur ?? ''} ${item.description ?? ''}`.toLocaleLowerCase().includes(query)));
  }, [catalog?.items, category, search]);
  const draftSummary = summarizeStaffDraft(lines);

  function choose(value: string) {
    setChoice(value);
    setSelections({});
    setMessage('');
    setQuantity(1);
    if (compact) setSheetOpen(true);
  }
  function closeSheet() {
    sheetRef.current?.close();
    setSheetOpen(false);
  }
  function updateChoice(group: DishOptionGroup, choiceId: string, checked: boolean) {
    setSelections(current => {
      const prior = current[group.id] ?? [];
      const next = group.max_select === 1 ? (checked ? [choiceId] : []) : checked ? [...prior, choiceId] : prior.filter(id => id !== choiceId);
      return { ...current, [group.id]: next };
    });
  }

  function addLine() {
    if (submittedRef.current || !table || !catalog?.tables.includes(table)) return;
    if (!dish && !bundle) { setMessage('Choose a dish or meal bundle first.'); return; }
    if (dish && !optionsValid) { setMessage('Choose the required dish options first.'); return; }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) { setMessage('Quantity must be between 1 and 20.'); return; }
    const product = dish ?? bundle!;
    let resolvedPrice = Number(product.price);
    if (dish) {
      try { resolvedPrice = resolveDishOptionPrice(dish.price, dish.order_options ?? [], selections).unitPrice; }
      catch { setMessage('Choose the required dish options first.'); return; }
    }
    const selectedNames = dish ? optionGroups.flatMap(group => (selections[group.id] ?? [])
      .map(choiceId => group.choices.find(option => option.id === choiceId)?.name ?? '').filter(Boolean)) : [];
    const line: DraftLine = { id: product.id, type: dish ? 'dish' : 'bundle', name: dish ? dish.name : bundle!.title,
      quantity, price: resolvedPrice, selections: dish ? selections : {}, optionLabel: selectedNames.join(', '), preparationNote: '' };
    const next = mergeStaffDraftLine(lines, line);
    if (!next) { setMessage('This addition would exceed 20 for this item and options. Reduce the quantity.'); return; }
    setLines(next);
    if (compact) closeSheet();
    // Start customizations for the next addition unchecked, without disturbing existing draft rows.
    setSelections({});
    setQuantity(1);
    setMessage('Added to this table’s order. Final prices are checked again when submitted.');
  }

  async function submit() {
    if (!catalog || !canSubmit || lines.length === 0 || submittedRef.current) return;
    submittedRef.current = true;
    const items: CartItem[] = lines.map(line => ({
      id: `${line.type}:${line.id}`, sourceId: line.id, name: line.name, price: line.price,
      currency: catalog.currency, poster_path: null, quantity: line.quantity,
      preparationNote: line.preparationNote,
      optionSelections: Object.fromEntries(Object.entries(line.selections).filter(([, ids]) => ids.length)),
    }));
    setBusy(true); setMessage('Checking current availability and prices…');
    let result: Awaited<ReturnType<typeof submitStaffTableOrder>>;
    try { result = await submitStaffTableOrder(restaurant, table, items); }
    catch { setMessage('Connection interrupted. Retry safely to check this submission.'); return; }
    finally { submittedRef.current = false; setBusy(false); }
    if (result.errorCode === 'REQUEST_TIMEOUT' || result.errorCode === 'REQUEST_FAILED') { setMessage('Could not confirm this submission. Your draft is still here. Submit it again to check; it will not be sent twice.'); return; }
    if (result.errorCode) { setMessage(result.errorCode === '42501' ? 'This table is not assigned to your account.' : 'The order could not be submitted. Refresh the menu and try again.'); return; }
    if (result.data?.status === 'unavailable') { setMessage('This table or menu is not available for ordering.'); return; }
    if (result.data?.status === 'limited') { setMessage('Please wait a moment before sending another order for this table.'); return; }
    const batch = result.data?.batch;
    if (result.data?.status !== 'submitted' || !batch?.id) {
      setMessage('Could not confirm this submission. Your draft is still here. Retry to check before starting another order.');
      return;
    }
    if (batch.status === 'cancelled') {
      setMessage('The previous attempt was cancelled. Review this draft before submitting again.');
      return;
    }
    setMessage(`Submitted · Batch ${batch.batch_no} · ${formatPrice(batch.estimated_total)}. Awaiting restaurant confirmation.`);
    setLines([]); onSubmitted();
  }

  const itemOptions = <>
    <div><p className="text-xs font-bold uppercase tracking-wider text-[#788178] dark:text-[#AAB4AA]">Selected item</p>{dish ? <><h4 className="mt-1 font-heading text-lg font-extrabold">{dish.name}</h4><p className="text-sm text-ink-muted dark:text-[#AAB4AA]">Base {formatPrice(dish.price)}</p></> : bundle ? <><h4 className="mt-1 font-heading text-lg font-extrabold">{bundle.title}</h4><p className="text-sm text-ink-muted dark:text-[#AAB4AA]">Bundle {formatPrice(bundle.price)}</p></> : <p className="mt-2 text-sm text-ink-muted dark:text-[#AAB4AA]">Tap a dish to see its sizes and extras.</p>}</div>
          {dish && optionGroups.map(group => <fieldset key={group.id} className="space-y-2 rounded-xl border border-current/15 p-3">
            <legend className="px-1 text-sm font-bold">{group.name}{group.required ? ' · Required' : ' · Optional'}</legend><div className="flex flex-wrap gap-2">
            {group.max_select === 1 && group.min_select === 0 && <label className="flex min-h-11 items-center gap-2 rounded-xl border border-current/15 px-3 text-sm">
              <input type="radio" name={`staff-${group.id}`} checked={!selections[group.id]?.length}
                onChange={event => { if (event.target.checked) updateChoice(group, '', false); }} />
              <span>None</span>
            </label>}
            {group.choices.filter(option => option.is_available).map(option => {
              const selected = selections[group.id]?.includes(option.id) ?? false;
              const controlId = `staff-option-${group.id}-${option.id}`;
              return <label key={option.id} htmlFor={controlId} className="flex min-h-11 items-center gap-2 rounded-xl border border-current/15 px-3 text-sm">
                <input id={controlId} type={group.max_select === 1 ? 'radio' : 'checkbox'} name={`staff-${group.id}`} checked={selected}
                  disabled={staffOptionChoiceDisabled(group.max_select, selections[group.id]?.length ?? 0, selected)} onChange={event => updateChoice(group, option.id, event.target.checked)} />
                <span>{option.name}</span>{group.kind === 'size' && option.price_override != null && <span className="text-xs text-ink-muted">{formatPrice(option.price_override)}</span>}
                {group.kind === 'modifier' && <span className="text-xs text-ink-muted">+{formatPrice(option.price_adjustment ?? 0)}</span>}
              </label>;
            })}</div>
          </fieldset>)}
          {bundle && <p className="rounded-xl bg-white p-3 text-sm dark:bg-night-panel">Includes {bundle.contents.map(item => `${item.quantity} × ${item.name}`).join(' · ')}.</p>}
  </>;
  const itemActions = <>
    {(dish || bundle) && <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">Quantity</span><div className="flex items-center gap-2"><button type="button" aria-label="Decrease quantity" className="flex h-11 w-11 items-center justify-center rounded-xl border border-current/20" disabled={quantity <= 1} onClick={() => setQuantity(value => Math.max(1, value - 1))}><Minus size={16} /></button><span className="min-w-8 text-center font-extrabold" aria-live="polite">{quantity}</span><button type="button" aria-label="Increase quantity" className="flex h-11 w-11 items-center justify-center rounded-xl border border-current/20" disabled={quantity >= 20} onClick={() => setQuantity(value => Math.min(20, value + 1))}><Plus size={16} /></button></div></div>}
          <button type="button" className={button + ' w-full bg-olive-deep text-white dark:bg-brass dark:text-night-base'} disabled={busy || !table || !choice || (dish !== undefined && !optionsValid)} onClick={addLine}>{compact ? 'Add to draft' : 'Add selected item'}</button>
  </>;

  return <section className="rounded-3xl border border-[#D9C99F] bg-white shadow-sm dark:border-[#3A463D] dark:bg-night-panel" aria-labelledby="assisted-order-title">
    <header className="rounded-t-3xl border-b border-paper-border bg-[#F7F3E9] px-4 py-4 dark:border-night-border dark:bg-[#202720] sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#8B6B2D] dark:text-[#D6B96D]">Table-side service</p><h3 id="assisted-order-title" tabIndex={-1} className="mt-1 scroll-mt-4 font-heading text-xl font-extrabold">Build an order</h3>
        <p className="mt-1 text-sm text-ink-muted dark:text-[#AAB4AA]">Choose dishes, review options, and submit to the existing table session.</p></div>
        {tableScope ? <p className="font-bold">Table {tableScope}</p> : <label className="min-w-[150px] space-y-1 text-xs font-bold"><span>Table</span><select aria-label="Order table" className={input + ' bg-white dark:bg-night-panel'} value={table} disabled={tableLocked} onChange={event => { if (!tableLocked && !submittedRef.current) setTable(event.target.value); }}>
          {catalog?.tables.map(value => <option key={value} value={value}>Table {value}</option>)}
        </select>{tableLocked && <span className="block font-normal text-ink-muted dark:text-[#AAB4AA]">{busy ? 'Sending this order to the selected table.' : 'Remove all draft items to change tables.'}</span>}</label>}
      </div>
    </header>
    {loading || catalogError ? <div className="m-4 space-y-2 rounded-xl bg-paper-subtle p-3 text-sm dark:bg-night-subtle">
      <p role="status">{loading ? 'Loading assigned menu…' : catalogError}</p>
      {catalogError && <button ref={catalogRetryRef} type="button" className={button + ' aria-disabled:opacity-50'} aria-disabled={loading} onClick={() => {
        if (loading) return;
        focusedCatalogRetry.current = document.activeElement === catalogRetryRef.current;
        setLoading(true);
        setCatalogAttempt(attempt => attempt + 1);
      }}>Retry menu</button>}
    </div> : !catalog || catalog.tables.length === 0 || (tableScope !== '' && !table) ?
      <p ref={catalogStatusRef} tabIndex={-1} role="status" className="m-4 rounded-xl bg-paper-subtle p-3 text-sm dark:bg-night-subtle">{tableScope ? 'Staff ordering is not available for this table.' : 'No active tables are assigned to this account.'}</p> : <div className="grid gap-4 p-4 pb-32 sm:p-5 sm:pb-5 md:grid-cols-[minmax(0,1.2fr)_minmax(280px,.8fr)]">
        <div className="min-w-0 space-y-4">
          <label className="relative block"><Search aria-hidden="true" className="absolute left-3 top-3.5 text-[#788178]" size={18} /><span className="sr-only">Search menu</span><input ref={catalogSearchRef} className={input + ' pl-10'} value={search} onChange={event => setSearch(event.target.value)} placeholder="Find a dish…" /></label>
          <nav aria-label="Menu categories" className="flex gap-2 overflow-x-auto pb-1">
            <button type="button" className={`${button} shrink-0 ${category === 'all' ? 'bg-olive-deep text-white dark:bg-brass dark:text-night-base' : ''}`} aria-pressed={category === 'all'} onClick={() => setCategory('all')}>All dishes</button>
            {catalog.categories.map(value => <button type="button" key={value.id} className={`${button} shrink-0 ${category === String(value.id) ? 'bg-olive-deep text-white dark:bg-brass dark:text-night-base' : ''}`} aria-pressed={category === String(value.id)} onClick={() => setCategory(String(value.id))}>{value.name}</button>)}
          </nav>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3">
            {visibleItems.map(item => {
              const image = getPosterUrl(item.poster_path);
              const selected = choice === `dish:${item.id}`;
              return <button type="button" key={item.id} aria-pressed={selected} onClick={() => choose(`dish:${item.id}`)} className={`group overflow-hidden rounded-2xl border text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A67C2F] ${selected ? 'border-[#A67C2F] ring-2 ring-brass/30' : 'border-paper-border hover:border-brass dark:border-[#354037]'}`}>
                <div className="relative aspect-[16/9] overflow-hidden bg-[#EEF0EA] dark:bg-night-subtle">{image ? <img src={image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]" /> : <div className="flex h-full items-center justify-center text-[#7C877D]"><UtensilsCrossed aria-hidden="true" size={28} /></div>}
                  <span className="absolute bottom-2 right-2 rounded-full bg-[#151B16]/90 px-3 py-1 text-sm font-extrabold text-white">{formatPrice(item.price)}</span>
                </div>
                <span className="block p-3"><span className="block text-xs font-semibold text-[#788178] dark:text-[#AAB4AA]">{item.category_name}</span><span className="mt-1 block font-heading font-extrabold">{item.name}</span>{item.description && <span className="mt-1 line-clamp-2 block text-xs text-ink-muted dark:text-[#AAB4AA]">{item.description}</span>}
                  {item.order_options?.some(group => group.is_available) && <span className="mt-2 inline-flex rounded-full bg-[#F6F0DF] px-2 py-1 text-[11px] font-bold text-[#72551C] dark:bg-[#383221] dark:text-[#E4CB8B]">Choose options</span>}
                </span>
              </button>;
            })}
            {visibleItems.length === 0 && <p role="status" className="rounded-2xl bg-paper-subtle p-5 text-sm dark:bg-night-subtle">No dishes match this search.</p>}
          </div>
          {catalog.bundles.length > 0 && <div className="space-y-2"><h4 className="font-heading font-extrabold">Meal bundles</h4><div className="grid gap-2 sm:grid-cols-2">{catalog.bundles.map(item => <button key={item.id} type="button" aria-pressed={choice === `bundle:${item.id}`} onClick={() => choose(`bundle:${item.id}`)} className={`min-h-16 rounded-2xl border p-3 text-left ${choice === `bundle:${item.id}` ? 'border-[#A67C2F] bg-[#FBF6E9] dark:bg-[#292B20]' : 'border-paper-border dark:border-[#354037]'}`}><span className="flex items-start justify-between gap-3"><span className="font-bold">{item.title}<span className="mt-1 block text-xs font-normal text-[#69736A] dark:text-[#AAB4AA]">{item.contents.map(part => `${part.quantity} × ${part.name}`).join(' · ')}</span></span><span className="whitespace-nowrap font-extrabold">{formatPrice(item.price)}</span></span></button>)}</div></div>}
        </div>
        <aside className="space-y-4 rounded-2xl border border-paper-border bg-[#FBFAF7] p-4 dark:border-[#354037] dark:bg-[#202720] md:sticky md:top-4 md:self-start">
          {!compact && <>{itemOptions}{itemActions}</>}
          <div ref={draftRef} className="scroll-mt-24 border-t border-paper-border pt-3 dark:border-[#354037]"><div className="flex items-center justify-between gap-2"><h4 className="font-heading font-extrabold">Draft order</h4><span className="text-xs font-semibold text-[#788178]">{draftSummary.itemCount} {draftSummary.itemCount === 1 ? 'item' : 'items'}</span></div>
            {lines.length === 0 ? <p className="mt-2 text-sm text-ink-muted dark:text-[#AAB4AA]">Added items will appear here.</p> : <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">{lines.map((line, index) => <li key={`${line.id}-${line.type}-${index}`} className="rounded-xl bg-white p-3 text-sm dark:bg-night-panel"><div className="flex items-start justify-between gap-2"><span className="min-w-0"><strong>{line.quantity} × {line.name}</strong>{line.optionLabel && <span className="block text-xs text-ink-muted dark:text-[#AAB4AA]">{line.optionLabel}</span>}<span className="mt-1 block text-xs text-ink-muted dark:text-[#AAB4AA]">{formatPrice(line.price)} each · before promotions</span></span><button type="button" className="min-h-9 shrink-0 px-2 text-xs font-bold text-rose-700 dark:text-rose-300" disabled={busy} onClick={() => { if (!submittedRef.current) setLines(current => current.filter((_, i) => i !== index)); }}>Remove</button></div><label className="mt-2 block space-y-1 text-xs font-semibold"><span>Preparation notes <span className="font-normal text-[#788178]">(optional, visible to restaurant staff)</span></span><textarea className={input + ' min-h-16 resize-y'} maxLength={240} disabled={busy} value={line.preparationNote} onChange={event => { if (!submittedRef.current) { const preparationNote = event.target.value; setLines(current => current.map((entry, lineIndex) => lineIndex === index ? { ...entry, preparationNote } : entry)); } }} placeholder="Example: no chilli, sauce on the side" /></label></li>)}</ul>}
            {lines.length > 0 && <><p className="mt-2 text-xs text-ink-muted dark:text-[#AAB4AA]">The server rechecks availability, modifiers, offers and bundle pricing. This is not a final bill.</p><p id="staff-draft-limit" role="status" className={limitNotice ? 'mt-2 text-sm font-semibold text-rose-700 dark:text-rose-300' : 'sr-only'}>{limitNotice}</p><button type="button" className={button + ' mt-3 w-full bg-olive-deep text-white dark:bg-brass dark:text-night-base'} disabled={!canSubmit} aria-describedby={limitNotice ? 'staff-draft-limit' : undefined} onClick={() => void submit()}>{busy ? 'Submitting…' : `Submit for Table ${table}`}</button></>}
          </div>
        </aside>
      </div>}
    {compact && <dialog ref={sheetRef} onCancel={event => { event.preventDefault(); closeSheet(); }}
      aria-labelledby="staff-item-sheet-title"
      className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[min(88dvh,42rem)] w-full max-w-xl overflow-hidden rounded-t-3xl border border-paper-border bg-[#FBFAF7] p-0 text-ink shadow-xl backdrop:bg-black/50 dark:border-[#354037] dark:bg-[#202720] dark:text-paper-base">
      <div className="flex max-h-[min(88dvh,42rem)] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-current/15 px-4 py-2">
          <div className="min-w-0"><h4 id="staff-item-sheet-title" className="font-heading font-extrabold">Customize item</h4>
            {table && <p className="text-xs text-[#586458] dark:text-[#B2BDB2]">Draft for Table {table}</p>}
          </div>
          <button type="button" aria-label="Close item options" onClick={closeSheet} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-current/20"><X size={18} aria-hidden="true" /></button>
        </header>
        <div key={choice} className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 py-3">{itemOptions}</div>
        <footer className="shrink-0 space-y-2 border-t border-current/15 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {message && <p role="status" className="text-sm">{message}</p>}
          {itemActions}
        </footer>
      </div>
    </dialog>}
    {message && <p role="status" aria-live="polite" className="border-t border-paper-border px-4 py-3 text-sm dark:border-[#354037]">{message}</p>}
    {lines.length > 0 && table && <div className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-xl items-center gap-3 rounded-2xl border border-brass bg-[#172019]/95 p-2 pl-4 text-white shadow-xl backdrop-blur sm:bottom-4 md:hidden" aria-label="Current order draft">
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => draftRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
        <span className="block text-xs font-semibold text-[#D8C89E]">Draft · {draftSummary.itemCount} {draftSummary.itemCount === 1 ? 'item' : 'items'}</span>
        <span className="block truncate text-sm font-extrabold">{limitNotice ? 'Review draft limits' : `Estimate ${formatPrice(draftSummary.subtotal)} · before offers`}</span>
      </button>
      <button type="button" className="min-h-12 shrink-0 rounded-xl bg-brass px-4 text-sm font-extrabold text-night-base disabled:opacity-50" disabled={!canSubmit} aria-describedby={limitNotice ? 'staff-draft-limit' : undefined} onClick={() => void submit()}>{busy ? 'Sending…' : `Send to Table ${table}`}</button>
    </div>}
  </section>;
}
