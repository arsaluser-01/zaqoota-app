import { useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { formatPrice } from '../../lib/currency';
import { estimateOfferPrice, toMinor, type OfferForm, type OwnerOffer } from '../../lib/offers';
import type { OwnerMenuItem } from '../../types/owner';
import { DisplayOfferPrice } from '../MenuOffers';

const initial: OfferForm = {
  title: '', badge: '', kind: 'percent', amount: '', timezone: 'Asia/Karachi', start_local: '', end_local: '',
  daily_from: '', daily_until: '', enabled: false, components: [{ id: '', quantity: 1 }],
};
const control = 'min-h-11 w-full min-w-0 rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm';
const button = 'min-h-11 rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold disabled:opacity-50';
const action = button + ' bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]';

function editable(offer: OwnerOffer): OfferForm {
  return {
    title: offer.title, badge: offer.badge ?? '', kind: offer.kind, amount: String(offer.amount), timezone: offer.timezone,
    start_local: offer.start_local ?? '', end_local: offer.end_local ?? '',
    daily_from: offer.daily_from?.slice(0, 5) ?? '', daily_until: offer.daily_until?.slice(0, 5) ?? '',
    enabled: offer.enabled, components: offer.components,
  };
}

export function OwnerMenuOffers({ restaurantId, dishes }: { restaurantId: string; dishes: OwnerMenuItem[] }) {
  const [offers, setOffers] = useState<OwnerOffer[]>([]);
  const [draft, setDraft] = useState<OfferForm | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const formHeading = useRef<HTMLHeadingElement>(null);
  const availableDishes = dishes.filter(dish => !dish.is_archived);

  useEffect(() => {
    let active = true;
    const api = supabase;
    if (!api) { setLoading(false); setNotice('Offer management is unavailable.'); return; }
    void api.rpc('owner_menu_offers', { p_restaurant: restaurantId }).then(({ data, error }) => {
      if (!active) return;
      setLoading(false);
      if (error) setNotice('Could not load offers.');
      else setOffers(data ?? []);
    });
    return () => { active = false; };
  }, [restaurantId]);

  function open(offer?: OwnerOffer, duplicate = false) {
    setEditing(offer && !duplicate ? offer.id : null);
    setDraft(offer ? { ...editable(offer), ...(duplicate ? { title: (offer.title.slice(0, 93) + ' copy'), enabled: false } : {}) } : initial);
    setNotice('');
    requestAnimationFrame(() => formHeading.current?.focus());
  }

  async function refresh() {
    const { data, error } = await supabase!.rpc('owner_menu_offers', { p_restaurant: restaurantId });
    if (error) setNotice('The change was saved. Reload the promotions tab to refresh the list.');
    else setOffers(data ?? []);
  }
  const base = (draft?.components ?? []).reduce((total, component) => {
    const dish = availableDishes.find(item => String(item.id) === component.id);
    return total + (dish ? toMinor(dish.price) * component.quantity : 0);
  }, 0);
  const preview = draft ? estimateOfferPrice(base, draft.kind, Number(draft.amount)) : null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !draft) return;
    if (preview === null || draft.components.some(part => !part.id || !Number.isInteger(part.quantity)) ||
      new Set(draft.components.map(part => part.id)).size !== draft.components.length) {
      setNotice('Choose different dishes and enter an offer price that is lower than the original value.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.rpc('save_menu_offer', { p_restaurant: restaurantId, p_id: editing, p_offer: draft });
      if (error) { setNotice('Could not save the offer. Check amounts, dishes and the schedule.'); return; }
      setDraft(null);
      setNotice('Offer saved.');
      await refresh();
    } finally { setBusy(false); }
  }

  async function change(id: string, operation: 'enable' | 'disable' | 'archive') {
    if (!supabase) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('change_menu_offer', {
        p_restaurant: restaurantId, p_id: id, p_action: operation,
      });
      if (error || !data) { setNotice('Could not update the offer.'); return; }
      setNotice(operation === 'archive' ? 'Offer archived.' : 'Availability updated.');
      if (editing === id) setDraft(null);
      await refresh();
    } finally { setBusy(false); }
  }

  function update<K extends keyof OfferForm>(key: K, value: OfferForm[K]) {
    setDraft(previous => previous && { ...previous, [key]: value });
  }
  function updatePart(index: number, part: OfferForm['components'][number]) {
    if (draft) update('components', draft.components.map((value, i) => index === i ? part : value));
  }

  return <section className="min-w-0 space-y-4 rounded-3xl border border-[#E6E2D8] bg-white p-4 dark:border-[#2F3B32] dark:bg-[#1A201B]">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-bold">Deals and meal bundles</h2>
      <button className={action} disabled={busy || loading} onClick={() => open()}>Create offer</button>
    </div>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {loading && <p role="status">Loading offers…</p>}
    {draft && <form className="space-y-3" onSubmit={event => void save(event)}>
      <h3 tabIndex={-1} ref={formHeading} className="font-bold">{editing ? 'Edit offer' : 'New offer'}</h3>
      <fieldset disabled={busy} className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">Offer label<input className={control} required maxLength={100} value={draft.title} onChange={e => update('title', e.target.value)} /></label>
          <label className="text-sm">Customer badge (optional)<input className={control} maxLength={40} value={draft.badge} onChange={e => update('badge', e.target.value)} /></label>
          <label className="text-sm">Offer type<select className={control} value={draft.kind} onChange={e => setDraft({
            ...draft, kind: e.target.value as OfferForm['kind'], components: [{ id: draft.components[0]?.id ?? '', quantity: 1 }],
          })}>
            <option value="percent" className="text-black">Percentage discount</option>
            <option value="fixed" className="text-black">Fixed discount</option>
            <option value="bundle" className="text-black">Meal bundle</option>
          </select></label>
          <label className="text-sm">{draft.kind === 'percent' ? 'Discount (%)' : draft.kind === 'fixed' ? 'Discount (Rs)' : 'Bundle price (Rs)'}
            <input className={control} required type="number" min="0.01" step="0.01" max={draft.kind === 'percent' ? 100 : 10000000}
              value={draft.amount} onChange={e => update('amount', e.target.value)} /></label>
          <label className="text-sm">Restaurant timezone<input className={control} required placeholder="Asia/Karachi"
            value={draft.timezone} onChange={e => update('timezone', e.target.value.trim())} /></label>
        </div>
        {draft.components.map((part, index) => <div key={index} className="grid gap-2 sm:grid-cols-[1fr_7rem_auto]">
          <label className="min-w-0 text-sm">Dish {index + 1}<select className={control} required value={part.id}
            onChange={e => updatePart(index, { ...part, id: e.target.value })}>
            <option value="" className="text-black">Select a dish</option>
            {part.id && !availableDishes.some(dish => String(dish.id) === part.id) &&
              <option value={part.id} className="text-black">Unavailable or removed dish</option>}
            {availableDishes.map(dish => <option className="text-black" key={dish.id} value={dish.id}>{dish.name}{dish.is_available ? '' : ' (unavailable)'}</option>)}
          </select></label>
          {draft.kind === 'bundle' && <>
            <label className="text-sm">Quantity<input className={control} required type="number" min={1} max={20}
              value={part.quantity || ''} onChange={e => updatePart(index, { ...part, quantity: Number(e.target.value) })} /></label>
            {draft.components.length > 1 && <button className={button + ' self-end'} type="button" onClick={() =>
              update('components', draft.components.filter((_, i) => i !== index))}>Remove dish {index + 1}</button>}
          </>}
        </div>)}
        {draft.kind === 'bundle' && <button className={button} type="button" disabled={draft.components.length >= 10}
          onClick={() => update('components', [...draft.components, { id: '', quantity: 1 }])}>Add bundle dish</button>}
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">Starts (optional)<input className={control} type="datetime-local" value={draft.start_local} onChange={e => update('start_local', e.target.value)} /></label>
          <label className="text-sm">Expires (optional)<input className={control} type="datetime-local" value={draft.end_local} onChange={e => update('end_local', e.target.value)} /></label>
          <label className="text-sm">Daily start (optional)<input className={control} type="time" value={draft.daily_from} onChange={e => update('daily_from', e.target.value)} /></label>
          <label className="text-sm">Daily end (optional)<input className={control} type="time" value={draft.daily_until} onChange={e => update('daily_until', e.target.value)} /></label>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={draft.enabled} onChange={e => update('enabled', e.target.checked)} />Enable offer</label>
        <div className="rounded-xl border border-current/20 p-3">
          <p className="font-semibold">Customer preview</p>
          <p className="break-words text-sm">{draft.title || 'Offer label'}</p>
          {preview !== null ? <>
            <p><DisplayOfferPrice price={preview / 100} offer={{ title: draft.title, original: base / 100 }} /></p>
            <p className="text-sm">Savings at regular prices {formatPrice((base - preview) / 100)}</p>
            {draft.kind === 'bundle' && <ul className="text-sm">
              {draft.components.map((part, index) => <li key={index}>{part.quantity} × {availableDishes.find(d => String(d.id) === part.id)?.name ?? 'Select a dish'}</li>)}
            </ul>}
          </> : <p className="text-sm">Select the dishes and enter a valid discount or bundle price.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={action}>Save offer</button>
          <button type="button" className={button} onClick={() => setDraft(null)}>Cancel</button>
        </div>
      </fieldset>
    </form>}
    {!loading && !offers.length && <p className="text-sm">No priced offers yet.</p>}
    <ul className="space-y-3">
      {offers.map(offer => <li key={offer.id} className="min-w-0 rounded-xl border border-current/20 p-3">
        <p className="break-words font-semibold">{offer.title}</p>
        <p className="text-sm">{offer.status} · {offer.timezone}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {!offer.archived && <>
            <button className={button} disabled={busy} onClick={() => open(offer)}>Edit</button>
            <button className={button} disabled={busy} onClick={() => void change(offer.id, offer.enabled ? 'disable' : 'enable')}>
              {offer.enabled ? 'Deactivate' : 'Activate'}
            </button>
            <button className={button} disabled={busy} onClick={() => void change(offer.id, 'archive')}>Archive</button>
          </>}
          <button className={button} disabled={busy} onClick={() => open(offer, true)}>Duplicate</button>
        </div>
      </li>)}
    </ul>
  </section>;
}
