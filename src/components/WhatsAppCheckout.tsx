import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import {
  buildWhatsAppOrderLink, formatOrderMessage, orderingModes, validateHandoffDetails,
  type ActiveOrdering, type HandoffDetails, type OrderingMode,
} from '../lib/whatsappOrder';
import type { CartItem } from '../types/cart';
import { Bike, ShoppingBag, UtensilsCrossed } from 'lucide-react';

type Props = {
  ordering: ActiveOrdering;
  restaurant: string;
  items: CartItem[];
  mode: OrderingMode;
  onReview: () => Promise<string | null>;
  pricesUnverified?: boolean;
};

const control = 'min-h-11 w-full rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#286855] dark:focus-visible:outline-[#F6C66A]';
const modeIcons = { dine_in: UtensilsCrossed, takeaway: ShoppingBag, delivery: Bike };
const emptyDetails: HandoffDetails = { customerName: '', contact: '', address: '' };

export function CheckoutMethodPicker({ modes, mode, table, disabled, onChange }: {
  modes: OrderingMode[];
  mode: OrderingMode | null;
  table: string | null;
  disabled: boolean;
  onChange: (mode: OrderingMode) => void;
}) {
  const name = useId();
  return (
    <fieldset disabled={disabled} className="space-y-2 text-sm">
      <legend className="font-semibold">How would you like to order?</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {modes.map(option => {
          const Icon = modeIcons[option];
          const selected = mode === option;
          return <label key={option} className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-[#286855] dark:focus-within:ring-[#F6C66A] ${selected
            ? 'border-[#C5A059] bg-[#C5A059]/15'
            : 'border-current/15 hover:border-[#C5A059]/50'}`}>
            <input type="radio" name={name} value={option} checked={selected} className="h-4 w-4 shrink-0 accent-[#286855] dark:accent-[#F6C66A]"
              onChange={() => onChange(option)} />
            <Icon className="h-4 w-4 shrink-0 text-[#86682C] dark:text-[#F6C66A]" aria-hidden="true" />
            <span className="min-w-0"><span className="block font-bold">{orderingModes[option]}</span>
              <span className="block text-xs text-[#636D64] dark:text-[#9BA69C]">{option === 'dine_in' ? table ? `Send to Table ${table}` : 'Arrange in WhatsApp chat' : option === 'takeaway' ? 'Arrange pickup in WhatsApp' : 'Arrange delivery in WhatsApp'}</span></span>
          </label>;
        })}
      </div>
    </fieldset>
  );
}

export function WhatsAppCheckout({ ordering, restaurant, items, mode, onReview, pricesUnverified = false }: Props) {
  const id = useId();
  const [details, setDetails] = useState<HandoffDetails>(emptyDetails);
  const [instructions, setInstructions] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [reviewed, setReviewed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reviewing = useRef(false);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const focusPreview = useRef(false);
  const formRevision = useRef(0);
  const [notice, setNotice] = useState('');
  const takeaway = mode === 'takeaway';
  const delivery = mode === 'delivery';
  const errors = validateHandoffDetails(mode, details);
  const invalid = Boolean(errors.customerName || errors.contact || errors.address);
  const fields = [errors.customerName && 'name', errors.contact && 'contact', errors.address && 'address'].filter(Boolean);
  // Off-premise drafts can never include the table from which they were started.
  const message = formatOrderMessage({ restaurant, mode, table: null, items, instructions, details });
  const href = invalid || !ordering.modes.includes(mode) ? null : buildWhatsAppOrderLink(ordering.phone, message);
  const isReviewed = !pricesUnverified && reviewed === href && href !== null;
  useLayoutEffect(() => {
    // A discarded draft must not become reviewed again when inputs return to an old value.
    formRevision.current++;
    focusPreview.current = false;
    setReviewed(null);
  }, [href]);
  useLayoutEffect(() => {
    if (pricesUnverified) {
      formRevision.current++;
      focusPreview.current = false;
      setReviewed(null);
    }
  }, [pricesUnverified]);
  useEffect(() => {
    if (!isReviewed || !focusPreview.current) return;
    focusPreview.current = false;
    // If focus moved somewhere else while checking the menu, leave it there.
    if (document.activeElement === document.body) previewHeading.current?.focus();
  }, [isReviewed]);

  function resetReview() { formRevision.current++; focusPreview.current = false; setReviewed(null); setNotice(''); }
  function edit(field: keyof HandoffDetails, value: string) {
    resetReview();
    setDetails(old => ({ ...old, [field]: value }));
  }
  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reviewing.current) return;
    const form = event.currentTarget;
    focusPreview.current = false;
    setAttempted(true);
    setReviewed(null);
    setNotice('');
    if (!href) {
      if (fields[0]) form.querySelector<HTMLElement>('[data-handoff-field="' + fields[0] + '"]')?.focus();
      else setNotice('WhatsApp ordering is currently unavailable.');
      return;
    }
    const revision = formRevision.current;
    reviewing.current = true;
    setBusy(true);
    try {
      const problem = await onReview();
      if (revision !== formRevision.current) return;
      if (problem) setNotice(problem);
      else {
        focusPreview.current = document.activeElement === reviewButton.current;
        setReviewed(href);
      }
    } catch {
      if (revision === formRevision.current) setNotice('Could not check the latest menu. Try again.');
    } finally {
      reviewing.current = false;
      setBusy(false);
    }
  }

  return (
    <form noValidate onSubmit={event => void review(event)} aria-label={orderingModes[mode] + ' via WhatsApp'} className="space-y-3 rounded-xl border border-[#C5A059]/45 p-3">
      <div className="space-y-1">
        <h3 className="font-bold">{orderingModes[mode]} via WhatsApp</h3>
        <p className="text-xs text-[#636D64] dark:text-[#9BA69C]">{mode === 'dine_in' ? 'This is a chat request, not a table submission. Ask the restaurant to confirm seating details.' : 'These details are only included in the WhatsApp draft. FoodLantern does not save them with your cart.'}</p>
      </div>
      {(takeaway || delivery) && <>
        <div className="space-y-1">
          <label htmlFor={id + '-name'} className="block text-sm font-semibold">Name</label>
          <input id={id + '-name'} data-handoff-field="name" className={control} type="text" autoComplete="name" maxLength={100} required value={details.customerName}
            aria-invalid={Boolean(attempted && errors.customerName)} aria-describedby={attempted && errors.customerName ? id + '-name-error' : undefined}
            onChange={event => edit('customerName', event.target.value)} />
          {attempted && errors.customerName && <p id={id + '-name-error'} className="text-xs text-rose-800 dark:text-rose-200">{errors.customerName}</p>}
        </div>
        <div className="space-y-1">
          <label htmlFor={id + '-contact'} className="block text-sm font-semibold">Contact phone</label>
          <input id={id + '-contact'} data-handoff-field="contact" className={control} type="tel" autoComplete="tel" maxLength={32} required value={details.contact}
            aria-invalid={Boolean(attempted && errors.contact)} aria-describedby={attempted && errors.contact ? id + '-contact-error' : undefined}
            onChange={event => edit('contact', event.target.value)} />
          {attempted && errors.contact && <p id={id + '-contact-error'} className="text-xs text-rose-800 dark:text-rose-200">{errors.contact}</p>}
        </div>
      </>}
      {delivery && <div className="space-y-1">
        <label htmlFor={id + '-address'} className="block text-sm font-semibold">Delivery address</label>
        <textarea id={id + '-address'} data-handoff-field="address" className={control} autoComplete="street-address" rows={2} maxLength={300} required value={details.address}
          aria-invalid={Boolean(attempted && errors.address)} aria-describedby={attempted && errors.address ? id + '-address-error' : undefined}
          onChange={event => edit('address', event.target.value)} />
        {attempted && errors.address && <p id={id + '-address-error'} className="text-xs text-rose-800 dark:text-rose-200">{errors.address}</p>}
      </div>}
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">{delivery ? 'Delivery instructions' : 'Order instructions'} (optional)</span>
        <textarea className={control} rows={2} maxLength={500} value={instructions}
          onChange={event => { resetReview(); setInstructions(event.target.value); }} />
      </label>
      <p role="status" className={notice ? 'text-sm' : 'sr-only'}>{notice}</p>
      {isReviewed ? (
        <>
          <h4 ref={previewHeading} tabIndex={-1} className="text-sm font-semibold">Review your WhatsApp message</h4>
          <p className="whitespace-pre-wrap break-words text-sm">{message}</p>
          <a href={href} target="_blank" rel="noopener noreferrer"
            className="flex min-h-11 items-center justify-center rounded-xl bg-[#283618] px-3 text-sm font-bold text-white dark:bg-[#C5A059] dark:text-[#131714]">
            Open WhatsApp
          </a>
        </>
      ) : (
        <button ref={reviewButton} type="submit" className={control + ' font-bold aria-disabled:opacity-50'} aria-disabled={busy}>{busy ? 'Checking the menu…' : takeaway ? 'Review takeaway message' : delivery ? 'Review delivery message' : 'Review dine-in message'}</button>
      )}
      <p className="text-xs">Opening WhatsApp prepares a draft. You still need to send it. Wait for the restaurant to confirm your order in chat.</p>
    </form>
  );
}
