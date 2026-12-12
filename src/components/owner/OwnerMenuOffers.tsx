import { useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { formatPrice } from '../../lib/currency';
import { estimateOfferPrice, offerSavings, quoteOfferComponents, toMinor, type OfferForm, type OfferSnapshot, type OwnerOffer } from '../../lib/offers';
import { readPublicOffers } from '../../lib/offersApi';
import type { OwnerMenuItem } from '../../types/owner';
import { BundleContents, DisplayOfferPrice, OfferBadge, bundleSavingsLabel } from '../MenuOffers';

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

export function OwnerMenuOffers({ restaurantId, publicCode, dishes }: { restaurantId: string; publicCode?: string; dishes: OwnerMenuItem[] }) {
  const [offers, setOffers] = useState<OwnerOffer[]>([]);
  const [draft, setDraft] = useState<OfferForm | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [formIssue, setFormIssue] = useState('');
  const [publicOffers, setPublicOffers] = useState<OfferSnapshot | null>(null);
  const pending = useRef(false);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const availableDishes = dishes.filter(dish => !dish.is_archived);

  useEffect(() => {
    let active = true;
    const api = supabase;
    if (!api) { setLoading(false); setNotice('Offer management is unavailable.'); return; }
    void Promise.all([api.rpc('owner_menu_offers', { p_restaurant: restaurantId }),
      publicCode ? readPublicOffers(publicCode) : Promise.resolve(null)])
      .then(([{ data, error }, visible]) => {
        if (!active) return;
        if (error || !Array.isArray(data)) setNotice('Could not load offers.');
        else setOffers(data);
        setPublicOffers(visible);
      }).catch(() => { if (active) setNotice('Could not load offers.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [restaurantId, publicCode]);

  function open(offer?: OwnerOffer, duplicate = false) {
    setEditing(offer && !duplicate ? offer.id : null);
    setDraft(offer ? { ...editable(offer), ...(duplicate ? { title: (offer.title.slice(0, 93) + ' copy'), enabled: false } : {}) } : initial);
    setNotice('');
    setFormIssue('');
    requestAnimationFrame(() => formHeading.current?.focus());
  }

  async function refresh() {
    try {
      const [{ data, error }, visible] = await Promise.all([supabase!.rpc('owner_menu_offers', { p_restaurant: restaurantId }),
        publicCode ? readPublicOffers(publicCode) : Promise.resolve(null)]);
      setPublicOffers(visible);
      if (!error && Array.isArray(data)) { setOffers(data); return true; }
    } catch { /* Keep the last confirmed list. */ }
    return false;
  }

  function quote(offer: OfferForm | OwnerOffer) {
    return quoteOfferComponents(offer.components, availableDishes, publicOffers?.discounts);
  }

  function bundleBlocker(offer: OfferForm | OwnerOffer, quoted: ReturnType<typeof quote>) {
    if (offer.kind !== 'bundle') return '';
    if (quoted.missing) return 'Select an available menu dish for each bundle item.';
    if (quoted.unavailable.length && offer.enabled) return `Unavailable dishes: ${quoted.unavailable.join(', ')}. Make them available or replace them first.`;
    const price = toMinor(Number(offer.amount));
    if (price > 0 && price >= quoted.separate) {
      return `The dishes cost ${formatPrice(quoted.separate / 100)} when bought separately${quoted.separate < quoted.regular ? ' at current dish prices' : ''}. Enter a bundle price below that total to show it to customers.`;
    }
    return '';
  }

  const quoted = draft ? quote(draft) : null;
  const base = quoted ? (draft?.kind === 'bundle' ? quoted.separate : quoted.regular) : 0;
  const preview = draft ? estimateOfferPrice(base, draft.kind, Number(draft.amount)) : null;
  const savings = preview === null ? null : offerSavings(base, preview);
  const blocker = draft && quoted ? bundleBlocker(draft, quoted) : '';

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !draft || pending.current) return;
    if (blocker) { setFormIssue(blocker); return; }
    if (preview === null || quoted?.missing || !draft.components.length ||
      new Set(draft.components.map(part => part.id)).size !== draft.components.length) {
      setFormIssue('Choose different dishes and enter a valid price lower than the original total.');
      return;
    }
    pending.current = true;
    setBusy(true);
    setFormIssue('');
    setNotice('');
    try {
      const { data, error } = await supabase.rpc('save_menu_offer', { p_restaurant: restaurantId, p_id: editing, p_offer: draft });
      if (error) {
        setFormIssue('Offer not saved. Check the price, dishes and schedule, then try again.');
        return;
      }
      if (typeof data !== 'string' || !data.trim()) {
        setFormIssue('Could not confirm that the offer saved. Reload Offers and check the list before trying again.');
        return;
      }
      setDraft(null);
      const refreshed = await refresh();
      setNotice(refreshed ? 'Offer saved. Check its status below.' : 'Offer saved. Reload Offers to refresh the list.');
    } catch {
      setFormIssue('Could not confirm that the offer saved. Reload Offers and check the list before trying again.');
    } finally { pending.current = false; setBusy(false); }
  }

  async function change(id: string, operation: 'enable' | 'disable' | 'archive') {
    if (!supabase || pending.current) return;
    const existing = offers.find(offer => offer.id === id);
    if (operation === 'enable' && existing) {
      const issue = bundleBlocker({ ...existing, enabled: true }, quote(existing));
      if (issue) { setNotice(issue); return; }
    }
    pending.current = true;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('change_menu_offer', {
        p_restaurant: restaurantId, p_id: id, p_action: operation,
      });
      if (error || !data) { setNotice('Could not update the offer.'); return; }
      setNotice(operation === 'archive' ? 'Offer archived.' : 'Availability updated.');
      if (editing === id) setDraft(null);
      if (!await refresh()) setNotice('The change was saved. Reload Offers to refresh the list.');
    } catch { setNotice('Could not confirm the change. Reload Offers to check.'); }
    finally { pending.current = false; setBusy(false); }
  }

  function update<K extends keyof OfferForm>(key: K, value: OfferForm[K]) {
    setFormIssue('');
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
    {draft && <form className="space-y-3" onSubmit={event => void save(event)} onInvalidCapture={() => setFormIssue("Check the highlighted fields before saving.")}>
      <h3 tabIndex={-1} ref={formHeading} className="font-bold">{editing ? 'Edit offer' : 'New offer'}</h3>
      <fieldset disabled={busy} className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">Offer label<input className={control} required maxLength={100} value={draft.title} onChange={e => update('title', e.target.value)} /></label>
          {draft.kind !== 'bundle' && (<label className="text-sm">Customer badge (optional)<input className={control} maxLength={40} value={draft.badge} onChange={e => update('badge', e.target.value)} /></label>)}
          <label className="text-sm">Offer type<select className={control + ' owner-menu-select'} value={draft.kind} onChange={e => setDraft({
            ...draft, kind: e.target.value as OfferForm['kind'], components: [{ id: draft.components[0]?.id ?? '', quantity: 1 }],
          })}>
            <option value="percent">Percentage discount</option>
            <option value="fixed">Fixed discount</option>
            <option value="bundle">Meal bundle</option>
          </select></label>
          <label className="text-sm">{draft.kind === 'percent' ? 'Discount (%)' : draft.kind === 'fixed' ? 'Discount (Rs)' : 'Bundle price (Rs)'}
            <input className={control} required type="number" min="0.01" step="0.01" max={draft.kind === 'percent' ? 100 : 10000000}
              value={draft.amount} onChange={e => update('amount', e.target.value)} /></label>
          <label className="text-sm">Restaurant timezone<input className={control} required placeholder="Asia/Karachi"
            value={draft.timezone} onChange={e => update('timezone', e.target.value.trim())} /></label>
        </div>
        {draft.components.map((part, index) => <div key={index} className="grid gap-2 sm:grid-cols-[1fr_7rem_auto]">
          <label className="min-w-0 text-sm">Dish {index + 1}<select className={control + ' owner-menu-select'} required value={part.id}
            onChange={e => updatePart(index, { ...part, id: e.target.value })}>
            <option value="">Select a dish</option>
            {part.id && !availableDishes.some(dish => String(dish.id) === part.id) &&
              <option value={part.id}>Unavailable or removed dish</option>}
            {availableDishes.map(dish => <option key={dish.id} value={dish.id}>{dish.name}{dish.is_available ? '' : ' (unavailable)'}</option>)}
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
        <div className="space-y-1 rounded-xl border border-current/20 p-3">
          <p className="font-semibold">Customer preview</p>
          {draft.kind === 'bundle' && <p className="text-xs">The savings badge updates automatically from the dish prices and bundle price.</p>}
          <p className="break-words text-sm">{draft.title || 'Offer label'}</p>
          {draft.kind === 'bundle' && quoted && !quoted.missing && <>
            <p className="text-sm">Separate dish total: <strong>{formatPrice(base / 100)}</strong></p>
            {base !== quoted.regular && <p className="text-xs">Regular menu total: {formatPrice(quoted.regular / 100)} before active dish discounts.</p>}
            <BundleContents contents={draft.components.map(part => ({ quantity: part.quantity,
              name: availableDishes.find(dish => String(dish.id) === part.id)?.name ?? 'Select a dish' }))} showHeading />
          </>}
          {preview !== null && savings ? <>
            <p><DisplayOfferPrice price={preview / 100} offer={{ title: draft.title, original: base / 100 }} prominent /></p>
            {draft.kind === 'bundle' ? <OfferBadge title={bundleSavingsLabel(base, preview)} />
              : <p className="text-sm">Customer saves <strong>{formatPrice(savings.minor / 100)}</strong>{savings.percent > 0 ? ` (${savings.percent}%)` : ''}.</p>}
          </> : !blocker && <p className="text-sm">Select the dishes and enter a valid discount or bundle price.</p>}
          {blocker && <p className="text-sm font-semibold text-[#923E18] dark:text-[#F6BA86]">{blocker}</p>}
        </div>
        {formIssue && <p role="alert" className="rounded-xl border border-current/25 p-3 text-sm font-semibold text-[#923E18] dark:text-[#F6BA86]">{formIssue}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={action}>{busy ? 'Saving offer…' : 'Save offer'}</button>
          <button type="button" className={button} onClick={() => setDraft(null)}>Cancel</button>
        </div>
      </fieldset>
    </form>}
    {!loading && !offers.length && <p className="text-sm">No priced offers yet.</p>}
    <ul className="space-y-3">
      {offers.map(offer => {
        const issue = !offer.archived && offer.enabled ? bundleBlocker(offer, quote(offer)) : '';
        const customerVisible = offer.kind === 'bundle' && publicOffers?.bundles.some(bundle => bundle.id === offer.id);
        return <li key={offer.id} className="min-w-0 rounded-xl border border-current/20 p-3">
        <p className="break-words font-semibold">{offer.title}</p>
        <p className="text-sm">{customerVisible ? 'Visible to customers' : issue ? 'Not shown to customers' : offer.status} · {offer.timezone}</p>
        {issue && !customerVisible && <p className="mt-1 text-sm text-[#923E18] dark:text-[#F6BA86]">{issue}</p>}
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
      </li>;
      })}
    </ul>
  </section>;
}
