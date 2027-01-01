import { X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { formatPrice } from '../../lib/currency';
import { bundleComponentName, bundleSizeChoices, estimateOfferPrice, offerSavings, quoteOfferComponents, toMinor, type OfferForm, type OfferSnapshot, type OwnerOffer } from '../../lib/offers';
import { readPublicOffers } from '../../lib/offersApi';
import type { OwnerMenuItem } from '../../types/owner';
import { BundleContents, DisplayOfferPrice } from '../MenuOffers';
import { PAKISTAN_TIME_ZONE } from '../../lib/pakistanTime';

const initial: OfferForm = {
  title: '', badge: '', kind: 'percent', amount: '', timezone: PAKISTAN_TIME_ZONE, start_local: '', end_local: '',
  daily_from: '', daily_until: '', enabled: false, components: [{ id: '', quantity: 1 }],
};
const control = 'min-h-11 w-full min-w-0 rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm';
const button = 'min-h-11 rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold disabled:opacity-50';
const action = button + ' bg-olive-deep text-white dark:bg-brass dark:text-night-base';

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
  const [savedNotice, setSavedNotice] = useState('');
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const createRef = useRef<HTMLButtonElement>(null);
  const returnOfferId = useRef<string | null>(null);
  const offerActions = useRef(new Map<string, HTMLButtonElement>());
  const [formIssue, setFormIssue] = useState('');
  const [publicOffers, setPublicOffers] = useState<OfferSnapshot | null>(null);
  const pending = useRef(false);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const editorDialog = useRef<HTMLDialogElement>(null);
  const editorTitle = useId();
  const editorOpen = draft !== null;

  useLayoutEffect(() => {
    const dialog = editorDialog.current;
    if (!editorOpen || !dialog) return;
    dialog.showModal();
    formHeading.current?.focus({ preventScroll: true });
    return () => { if (dialog.open) dialog.close(); };
  }, [editorOpen]);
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
    returnOfferId.current = offer?.id ?? null;
    setEditing(offer && !duplicate ? offer.id : null);
    setDraft(offer ? { ...editable(offer), ...(duplicate ? { title: (offer.title.slice(0, 93) + ' copy'), enabled: false } : {}) } : initial);
    setNotice('');
    setSavedNotice('');
    setFormIssue('');
  }

  function cancel() {
    if (pending.current) return;
    setDraft(null);
    setEditing(null);
    setFormIssue('');
    requestAnimationFrame(() => {
      const id = returnOfferId.current;
      (id ? offerActions.current.get(id) ?? createRef.current : createRef.current)?.focus();
    });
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
    return quoteOfferComponents(offer.components, availableDishes, publicOffers?.discounts, offer.kind === 'bundle');
  }

  function bundleBlocker(offer: OfferForm | OwnerOffer, quoted: ReturnType<typeof quote>) {
    if (offer.kind !== 'bundle') return '';
    if (quoted.missing) return 'Select an available menu dish for each bundle item.';
    if (quoted.requiredExtras.length) return `Required extras need a separate order: ${quoted.requiredExtras.join(', ')}. Replace these dishes to save a fixed bundle.`;
    if (quoted.missingSizes.length) return `Choose an available size for: ${quoted.missingSizes.join(', ')}.`;
    if (quoted.unavailable.length && offer.enabled) return `Unavailable dishes: ${quoted.unavailable.join(', ')}. Make them available or replace them first.`;
    const price = toMinor(Number(offer.amount));
    if (price > 0 && price >= quoted.separate) {
      return `The dishes cost ${formatPrice(quoted.separate / 100)} when bought separately${quoted.separate < quoted.regular ? ' at current dish prices' : ''}. Enter a bundle price below that total to show it to customers.`;
    }
    return '';
  }

  const quoted = draft ? quote(draft) : null;
  const base = quoted ? (draft?.kind === 'bundle' ? quoted.separate : quoted.regular) : 0;
  const incompleteBundle = draft?.kind === 'bundle' &&
    (quoted?.missing || quoted?.missingSizes.length || quoted?.requiredExtras.length);
  const preview = draft && !incompleteBundle ? estimateOfferPrice(base, draft.kind, Number(draft.amount)) : null;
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
    setSavedNotice('');
    try {
      const { data, error } = await supabase.rpc('save_menu_offer', { p_restaurant: restaurantId, p_id: editing, p_offer: draft });
      if (error) {
        setFormIssue(typeof error.message === 'string' && error.message.startsWith('Choose an available size')
          ? 'A bundle size is missing or no longer available. Check each included dish and try again.'
          : 'Offer not saved. Check the price, dishes and schedule, then try again.');
        return;
      }
      if (typeof data !== 'string' || !data.trim()) {
        setFormIssue('Could not confirm that the offer saved. Reload Offers and check the list before trying again.');
        return;
      }
      const confirmation = editing ? `Changes saved to “${draft.title.trim()}”.` : `“${draft.title.trim()}” created.`;
      setSavedNotice(confirmation);
      setDraft(null);
      setEditing(null);
      requestAnimationFrame(() => noticeRef.current?.focus());
      if (!await refresh()) setSavedNotice(confirmation + ' Reload Offers to refresh the list.');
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

  return <section className="min-w-0 space-y-4 rounded-3xl border border-paper-border bg-white p-4 dark:border-night-border dark:bg-night-panel">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-bold">Deals and meal bundles</h2>
      {!draft && <button ref={createRef} type="button" className={action} disabled={busy || loading} onClick={() => open()}>Create offer</button>}
    </div>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    <div role="status" aria-atomic="true">
      {savedNotice && <p ref={noticeRef} tabIndex={-1} className="scroll-mt-4 rounded-xl border border-[#6D8769] bg-[#EDF4E9] p-3 text-sm font-semibold text-[#23462A] outline-none focus-visible:ring-2 focus-visible:ring-[#496E4B] dark:bg-[#213729] dark:text-[#D5EDCD]">{savedNotice}</p>}
    </div>
    {loading && <p role="status">Loading offers…</p>}
    {draft && <dialog ref={editorDialog} aria-labelledby={editorTitle} data-owner-offer-dialog=""
      onCancel={event => { event.preventDefault(); cancel(); }}
      className="fixed inset-0 m-auto max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto overscroll-contain scroll-pt-24 scroll-pb-28 rounded-2xl border border-[#D9D6C9] bg-white p-0 text-ink shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-sm dark:border-[#465446] dark:bg-night-panel dark:text-cream">
      <form onSubmit={event => void save(event)} onInvalidCapture={() => setFormIssue("Check the highlighted fields before saving.")}>
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-current/15 bg-white px-4 py-3 dark:bg-night-panel">
        <div>
          <p className="text-xs font-semibold">{editing ? 'Editing an existing offer' : 'Creating a new offer'}</p>
          <h3 id={editorTitle} tabIndex={-1} ref={formHeading} className="break-words text-lg font-bold">
            {editing ? `Edit offer: ${offers.find(offer => offer.id === editing)?.title ?? draft.title}` : 'New offer'}
          </h3>
        </div>
        <button type="button" aria-label="Close offer editor" className={button + ' grid min-w-11 shrink-0 place-items-center'} disabled={busy} onClick={cancel}>
          <X aria-hidden="true" className="size-5" />
        </button>
      </header>
      <fieldset disabled={busy} className="min-w-0 space-y-3 px-4 py-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">Offer label<input className={control} required maxLength={100} value={draft.title} onChange={e => update('title', e.target.value)} /></label>
          <label className="text-sm">Customer badge (optional)<input className={control} maxLength={40} value={draft.badge} onChange={e => update('badge', e.target.value)} /></label>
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
          <label className="text-sm">Restaurant timezone<input className={control} required placeholder={PAKISTAN_TIME_ZONE}
            value={draft.timezone} onChange={e => update('timezone', e.target.value.trim())} /></label>
        </div>
        {draft.components.map((part, index) => {
          const dish = availableDishes.find(dish => String(dish.id) === part.id);
          const choices = draft.kind === 'bundle' ? bundleSizeChoices(dish) : null;
          return <div key={index} className="grid gap-2 rounded-xl border border-current/15 p-2 sm:grid-cols-2">
          <label className="min-w-0 text-sm">Dish {index + 1}<select className={control + ' owner-menu-select'} required value={part.id}
            onChange={e => updatePart(index, { id: e.target.value, quantity: part.quantity })}>
            <option value="">Select a dish</option>
            {part.id && !availableDishes.some(dish => String(dish.id) === part.id) &&
              <option value={part.id}>Unavailable or removed dish</option>}
            {availableDishes.map(dish => <option key={dish.id} value={dish.id}>{dish.name}{dish.is_available ? '' : ' (unavailable)'}</option>)}
          </select></label>
          {draft.kind === 'bundle' && <>
            {choices !== null && <label className="min-w-0 text-sm">Size for dish {index + 1}<select
              className={control + ' owner-menu-select'} required value={part.size_choice_id ?? ''}
              onChange={e => updatePart(index, { ...part, size_choice_id: e.target.value || undefined })}>
              <option value="">Choose a size</option>
              {part.size_choice_id && !choices.some(choice => choice.id === part.size_choice_id) &&
                <option value={part.size_choice_id}>Previously selected size is unavailable</option>}
              {choices.map(choice => <option key={choice.id} value={choice.id}>
                {choice.name} · {formatPrice(Number(choice.price_override))}
              </option>)}
            </select></label>}
            <label className="text-sm">Quantity<input className={control} required type="number" min={1} max={20}
              value={part.quantity || ''} onChange={e => updatePart(index, { ...part, quantity: Number(e.target.value) })} /></label>
            {draft.components.length > 1 && <button className={button + ' self-end'} type="button" onClick={() =>
              update('components', draft.components.filter((_, i) => i !== index))}>Remove dish {index + 1}</button>}
          </>}
        </div>;
        })}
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
          <p className="break-words text-sm">{draft.title || 'Offer label'}</p>
          {draft.kind === 'bundle' && quoted && !quoted.missing && <>
            <p className="text-sm">Separate dish total: <strong>{formatPrice(base / 100)}</strong></p>
            {base !== quoted.regular && <p className="text-xs">Regular menu total: {formatPrice(quoted.regular / 100)} before active dish discounts.</p>}
            <BundleContents contents={draft.components.map(part => {
              const dish = availableDishes.find(d => String(d.id) === part.id);
              return { quantity: part.quantity, name: dish ? bundleComponentName(dish, part) : 'Select a dish' };
            })} showHeading />
          </>}
          {preview !== null && savings ? <>
            <p><DisplayOfferPrice price={preview / 100} offer={{ title: draft.title, original: base / 100 }} prominent /></p>
            <p className="text-sm">Customer saves <strong>{formatPrice(savings.minor / 100)}</strong>{savings.percent > 0 ? ` (${savings.percent}%)` : ''}.</p>
          </> : !blocker && <p className="text-sm">Select the dishes and enter a valid discount or bundle price.</p>}
          {blocker && <p className="text-sm font-semibold text-[#923E18] dark:text-[#F6BA86]">{blocker}</p>}
        </div>
      </fieldset>
      <footer className="sticky bottom-0 z-10 space-y-2 border-t border-current/15 bg-white px-4 py-3 dark:bg-night-panel">
        <p role="alert" aria-atomic="true" className={formIssue ? "text-sm font-semibold text-[#923E18] dark:text-[#F6BA86]" : "sr-only"}>{formIssue}</p>
        <p role="status" aria-atomic="true" className={busy ? "text-sm font-semibold" : "sr-only"}>
          {busy ? 'Saving. Keep this page open until you see confirmation.' : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} aria-busy={busy} className={action}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create offer'}
          </button>
          <button type="button" disabled={busy} className={button} onClick={cancel}>Cancel</button>
        </div>
      </footer>
      </form>
    </dialog>}

    {!draft && !loading && !offers.length && <p className="text-sm">No priced offers yet.</p>}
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
            <button type="button" ref={node => { if (node) offerActions.current.set(offer.id, node); else offerActions.current.delete(offer.id); }}
              className={button} disabled={busy} onClick={() => open(offer)}>Edit</button>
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
