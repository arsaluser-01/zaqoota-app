import { useEffect, useMemo, useState } from 'react';
import { formatPrice } from '../../lib/currency';
import { submitStaffTableOrder } from '../../lib/tableOrders';
import { validStaffOptionSelections } from '../../lib/staffOrders';
import type { CartItem } from '../../types/cart';
import type { DishOptionGroup, DishOptionSelections } from '../../types/menu';
import { supabase } from '../../lib/supabase';
import { button, input } from './service';

type AssistedDish = { id: string; name: string; name_ur: string | null; price: number; order_options: DishOptionGroup[] };
type AssistedBundle = { id: string; title: string; price: number; original: number; contents: { id: string; name: string; quantity: number }[] };
type AssistedCatalog = { currency: string; tables: string[]; items: AssistedDish[]; bundles: AssistedBundle[] };
type DraftLine = { id: string; type: 'dish' | 'bundle'; name: string; quantity: number; price: number; selections: DishOptionSelections; optionLabel: string };

export default function StaffAssistedOrder({ restaurant, onSubmitted }: { restaurant: string; onSubmitted: () => void }) {
  const [catalog, setCatalog] = useState<AssistedCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [table, setTable] = useState('');
  const [choice, setChoice] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [selections, setSelections] = useState<DishOptionSelections>({});
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void (async () => {
      if (!supabase) { if (active) { setCatalog(null); setMessage('Staff ordering is unavailable.'); setLoading(false); } return; }
      const { data, error } = await supabase.rpc('get_staff_order_catalog', { p_restaurant: restaurant });
      if (!active) return;
      if (error) { setCatalog(null); setMessage('Could not load the menu for your assigned restaurant.'); }
      else {
        const result = data as AssistedCatalog;
        setCatalog(result);
        setTable(current => result.tables.includes(current) ? current : result.tables[0] ?? '');
        setMessage('');
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [restaurant]);

  const [kind, id] = choice.split(':');
  const dish = kind === 'dish' ? catalog?.items.find(item => item.id === id) : undefined;
  const bundle = kind === 'bundle' ? catalog?.bundles.find(item => item.id === id) : undefined;
  const optionGroups = useMemo(() => dish?.order_options?.filter(group => group.is_available) ?? [], [dish]);
  const optionsValid = !dish || (
    !dish.order_options?.some(group => group.required && !group.is_available) &&
    validStaffOptionSelections(optionGroups, selections)
  );

  function choose(value: string) {
    setChoice(value);
    setSelections({});
    setMessage('');
  }

  function updateChoice(group: DishOptionGroup, choiceId: string, checked: boolean) {
    setSelections(current => {
      const prior = current[group.id] ?? [];
      const next = group.max_select === 1
        ? (checked ? [choiceId] : [])
        : checked ? [...prior, choiceId] : prior.filter(id => id !== choiceId);
      return { ...current, [group.id]: next };
    });
  }

  function addLine() {
    if (!dish && !bundle) { setMessage('Choose a dish or meal bundle first.'); return; }
    if (dish && !optionsValid) { setMessage('Choose the required dish options first.'); return; }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) { setMessage('Quantity must be between 1 and 20.'); return; }
    const product = dish ?? bundle!;
    const selectedNames = dish ? optionGroups.flatMap(group =>
      (selections[group.id] ?? []).map(choiceId => group.choices.find(choice => choice.id === choiceId)?.name ?? '')).filter(Boolean) : [];
    const optionLabel = selectedNames.join(', ');
    const line: DraftLine = {
      id: product.id, type: dish ? 'dish' : 'bundle', name: dish ? dish.name : bundle!.title,
      quantity, price: Number(product.price), selections: dish ? selections : {}, optionLabel,
    };
    setLines(current => {
      const fingerprint = (entry: DraftLine) => JSON.stringify([entry.id, entry.type, entry.selections]);
      const existing = current.find(entry => fingerprint(entry) === fingerprint(line));
      if (existing) return current.map(entry => entry === existing ? { ...entry, quantity: Math.min(20, entry.quantity + line.quantity) } : entry);
      return [...current, line];
    });
    setMessage('Added to this table’s order. Prices are checked again when submitted.');
  }

  async function submit() {
    if (!catalog || !table || lines.length === 0 || busy) return;
    const items: CartItem[] = lines.map(line => ({
      id: `${line.type}:${line.id}`, sourceId: line.id, name: line.name, price: line.price,
      currency: catalog.currency, poster_path: null, quantity: line.quantity,
      optionSelections: Object.fromEntries(Object.entries(line.selections).filter(([, ids]) => ids.length)),
    }));
    setBusy(true);
    setMessage('Checking current availability and prices…');
    let result: Awaited<ReturnType<typeof submitStaffTableOrder>>;
    try { result = await submitStaffTableOrder(restaurant, table, items); }
    catch { setBusy(false); setMessage('The connection interrupted this order. Retry to check the same submission safely.'); return; }
    setBusy(false);
    if (result.errorCode) {
      setMessage(result.errorCode === '42501' ? 'This table is not assigned to your account.' : 'The order could not be submitted. Refresh the menu and try again.');
      return;
    }
    if (result.data?.status === 'unavailable') { setMessage('This table or menu is not available for ordering.'); return; }
    if (result.data?.status === 'limited') { setMessage('Please wait a moment before sending another order for this table.'); return; }
    const batch = result.data?.batch;
    setMessage(batch ? `Submitted · Batch ${batch.batch_no} · ${formatPrice(batch.estimated_total)}. Awaiting restaurant confirmation.` : 'Order submitted.');
    setLines([]);
    onSubmitted();
  }

  return <section className="space-y-3 rounded-2xl border border-[#C5A059]/35 bg-[#FFFCF5] p-4 dark:bg-[#202720]" aria-labelledby="assisted-order-title">
    <div><h3 id="assisted-order-title" className="font-heading font-extrabold">Take a table order</h3>
      <p className="mt-1 text-xs text-[#636D64] dark:text-[#AAB4AA]">Submitted to the same table session and validated against live menu prices. Final billing stays with the POS.</p></div>
    {loading ? <p role="status" className="text-sm">Loading assigned menu…</p> : !catalog || catalog.tables.length === 0 ?
      <p role="status" className="rounded-xl bg-[#F3EFEA] p-3 text-sm dark:bg-[#242D26]">No active tables are assigned to this account.</p> : <>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <label className="space-y-1 text-xs font-semibold"><span>Table</span><select className={input} value={table} onChange={event => setTable(event.target.value)}>
          {catalog.tables.map(value => <option key={value} value={value}>Table {value}</option>)}
        </select></label>
        <label className="space-y-1 text-xs font-semibold"><span>Dish or meal bundle</span><select className={input} value={choice} onChange={event => choose(event.target.value)}>
          <option value="">Choose a menu item</option>
          <optgroup label="Dishes">{catalog.items.map(item => <option key={item.id} value={`dish:${item.id}`}>{item.name} · {formatPrice(item.price)}</option>)}</optgroup>
          {catalog.bundles.length > 0 && <optgroup label="Meal bundles">{catalog.bundles.map(item => <option key={item.id} value={`bundle:${item.id}`}>{item.title} · {formatPrice(item.price)}</option>)}</optgroup>}
        </select></label>
      </div>
      {dish?.order_options?.some(group => group.required && !group.is_available) && <p role="alert" className="rounded-xl bg-amber-500/10 p-3 text-sm">This dish has a required option that is unavailable. Ask the owner to update it before ordering.</p>}
      {dish && optionGroups.map(group => <fieldset key={group.id} className="space-y-2 rounded-xl border border-current/15 p-3">
        <legend className="px-1 text-sm font-bold">{group.name}{group.required ? ' · Required' : ' · Optional'}</legend>
        <div className="flex flex-wrap gap-2">{group.choices.filter(choice => choice.is_available).map(choice => {
          const selected = selections[group.id]?.includes(choice.id) ?? false;
          const controlId = `staff-option-${group.id}-${choice.id}`;
          return <label key={choice.id} htmlFor={controlId} className="flex min-h-11 items-center gap-2 rounded-xl border border-current/15 px-3 text-sm">
            <input id={controlId} type={group.max_select === 1 ? 'radio' : 'checkbox'} name={`staff-${group.id}`}
              checked={selected} disabled={!selected && (selections[group.id]?.length ?? 0) >= group.max_select}
              onChange={event => updateChoice(group, choice.id, event.target.checked)} />
            <span>{choice.name}</span>
            {group.kind === 'size' && choice.price_override != null && <span className="text-xs text-[#636D64]">{formatPrice(choice.price_override)}</span>}
            {group.kind === 'modifier' && <span className="text-xs text-[#636D64]">+{formatPrice(choice.price_adjustment ?? 0)}</span>}
          </label>;
        })}</div>
      </fieldset>)}
      {bundle && <p className="rounded-xl bg-white p-3 text-sm dark:bg-[#1A201B]">Includes {bundle.contents.map(item => `${item.quantity} × ${item.name}`).join(' · ')}. The bundle price is rechecked on submit.</p>}
      <div className="flex flex-wrap items-end gap-2">
        <label className="w-28 space-y-1 text-xs font-semibold"><span>Quantity</span><input className={input} type="number" min={1} max={20} step={1} value={quantity} onChange={event => setQuantity(Number(event.target.value))} /></label>
        <button type="button" className={button} disabled={!choice || (dish !== undefined && !optionsValid)} onClick={addLine}>Add to order</button>
      </div>
      {lines.length > 0 && <div className="space-y-2 rounded-xl border border-current/15 p-3">
        <h4 className="text-sm font-bold">Order to submit</h4>
        {lines.map((line, index) => <div key={`${line.id}-${line.type}-${index}`} className="flex items-start justify-between gap-2 text-sm">
          <span>{line.quantity} × {line.name}{line.optionLabel ? ` — ${line.optionLabel}` : ''}</span>
          <button type="button" className="min-h-9 px-2 text-xs font-semibold text-rose-700 dark:text-rose-300" onClick={() => setLines(current => current.filter((_, i) => i !== index))}>Remove</button>
        </div>)}
        <p className="text-xs text-[#636D64] dark:text-[#AAB4AA]">Discounts and bundle pricing are validated by the order service. No customer charge is collected here.</p>
        <button type="button" className={button + ' bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'} disabled={busy} onClick={() => void submit()}>
          {busy ? 'Submitting…' : `Submit order for Table ${table}`}
        </button>
      </div>}
    </>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}
