import { useMenuCopy } from '../lib/menuCopy';
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import {
  buildWhatsAppOrderLink, formatOrderMessage, orderingModes, validateHandoffDetails,
  type ActiveOrdering, type HandoffDetails, type OrderingMode,
} from '../lib/whatsappOrder';
import type { CartItem } from '../types/cart';

type Props = {
  ordering: ActiveOrdering;
  restaurant: string;
  items: CartItem[];
  mode: OrderingMode;
  onReview: () => Promise<string | null>;
  pricesUnverified?: boolean;
};

const control = 'min-h-11 w-full rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#286855] dark:focus-visible:outline-[#F6C66A]';
const emptyDetails: HandoffDetails = { customerName: '', contact: '', address: '' };

export function CheckoutMethodPicker({ modes, mode, table, disabled, onChange }: {
  modes: OrderingMode[];
  mode: OrderingMode | null;
  table: string | null;
  disabled: boolean;
  onChange: (mode: OrderingMode) => void;
}) {
  const tr = useMenuCopy();
  const id = useId();
  const description = mode === 'dine_in' ? (table ? tr("Send to Table {table}", { table }) : tr("Send to the restaurant"))
    : mode === 'takeaway' ? tr("Arrange pickup in WhatsApp")
    : mode === 'delivery' ? tr("Arrange delivery in WhatsApp") : '';
  if (!modes.length) return null;
  return (
    <div className="space-y-1.5 text-sm">
      {modes.length === 1 && mode ? (
        <p className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-current/15 px-3 py-2.5">
          <span className="font-semibold">{tr("Order type")}</span><strong>{tr(orderingModes[mode])}</strong>
        </p>
      ) : <>
        <label htmlFor={id} className="block font-semibold">{tr("Order type")}</label>
        <select id={id} value={mode ?? ''} disabled={disabled} aria-describedby={description ? id + '-hint' : undefined}
          className={control + ' cursor-pointer bg-[#FAF8F5] font-semibold dark:bg-[#1A201B] disabled:cursor-not-allowed disabled:opacity-60'}
          onChange={event => {
            const selected = modes.find(option => option === event.currentTarget.value);
            if (selected) onChange(selected);
          }}>
          {!mode && <option value="" disabled>{tr("Select order type")}</option>}
          {modes.map(option => <option key={option} value={option}>{tr(orderingModes[option])}</option>)}
        </select>
      </>}
      {description && <p id={id + '-hint'} className="text-xs text-[#636D64] dark:text-[#9BA69C]">{description}</p>}
    </div>
  );
}

export function WhatsAppCheckout({ ordering, restaurant, items, mode, onReview, pricesUnverified = false }: Props) {
  const tr = useMenuCopy();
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
      else setNotice(tr("WhatsApp ordering is currently unavailable."));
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
      if (revision === formRevision.current) setNotice(tr("Could not check the latest menu. Try again."));
    } finally {
      reviewing.current = false;
      setBusy(false);
    }
  }

  return (
    <form noValidate onSubmit={event => void review(event)} aria-label={tr("{mode} via WhatsApp", { mode: tr(orderingModes[mode]) })} className="space-y-3 rounded-xl border border-[#C5A059]/45 p-3">
      <div className="space-y-1">
        <h3 className="font-bold">{tr("{mode} via WhatsApp", { mode: tr(orderingModes[mode]) })}</h3>
        <p className="text-xs text-[#636D64] dark:text-[#9BA69C]">{mode === 'dine_in' ? tr("This is a chat request, not a table submission. Ask the restaurant to confirm seating details.") : tr("These details are only included in the WhatsApp draft. FoodLantern does not save them with your cart.")}</p>
      </div>
      {(takeaway || delivery) && <>
        <div className="space-y-1">
          <label htmlFor={id + '-name'} className="block text-sm font-semibold">{tr("Name")}</label>
          <input id={id + '-name'} data-handoff-field="name" className={control} type="text" autoComplete="name" maxLength={100} required value={details.customerName}
            aria-invalid={Boolean(attempted && errors.customerName)} aria-describedby={attempted && errors.customerName ? id + '-name-error' : undefined}
            onChange={event => edit('customerName', event.target.value)} />
          {attempted && errors.customerName && <p id={id + '-name-error'} className="text-xs text-rose-800 dark:text-rose-200">{tr(errors.customerName)}</p>}
        </div>
        <div className="space-y-1">
          <label htmlFor={id + '-contact'} className="block text-sm font-semibold">{tr("Contact phone")}</label>
          <input id={id + '-contact'} data-handoff-field="contact" className={control} type="tel" autoComplete="tel" maxLength={32} required value={details.contact}
            aria-invalid={Boolean(attempted && errors.contact)} aria-describedby={attempted && errors.contact ? id + '-contact-error' : undefined}
            onChange={event => edit('contact', event.target.value)} />
          {attempted && errors.contact && <p id={id + '-contact-error'} className="text-xs text-rose-800 dark:text-rose-200">{tr(errors.contact)}</p>}
        </div>
      </>}
      {delivery && <div className="space-y-1">
        <label htmlFor={id + '-address'} className="block text-sm font-semibold">{tr("Delivery address")}</label>
        <textarea id={id + '-address'} data-handoff-field="address" className={control} autoComplete="street-address" rows={2} maxLength={300} required value={details.address}
          aria-invalid={Boolean(attempted && errors.address)} aria-describedby={attempted && errors.address ? id + '-address-error' : undefined}
          onChange={event => edit('address', event.target.value)} />
        {attempted && errors.address && <p id={id + '-address-error'} className="text-xs text-rose-800 dark:text-rose-200">{tr(errors.address)}</p>}
      </div>}
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">{delivery ? tr("Delivery instructions") : tr("Order instructions")} {tr("(optional)")}</span>
        <textarea className={control} rows={2} maxLength={500} value={instructions}
          onChange={event => { resetReview(); setInstructions(event.target.value); }} />
      </label>
      <p role="status" className={notice ? 'text-sm' : 'sr-only'}>{tr(notice)}</p>
      {isReviewed ? (
        <>
          <h4 ref={previewHeading} tabIndex={-1} className="text-sm font-semibold">{tr("Review your WhatsApp message")}</h4>
          <p className="whitespace-pre-wrap break-words text-sm">{message}</p>
          <a href={href} target="_blank" rel="noopener noreferrer"
            className="flex min-h-11 items-center justify-center rounded-xl bg-[#283618] px-3 text-sm font-bold text-white dark:bg-[#C5A059] dark:text-[#131714]">
            {tr('Open WhatsApp')}
          </a>
        </>
      ) : (
        <button ref={reviewButton} type="submit" className={control + ' font-bold aria-disabled:opacity-50'} aria-disabled={busy}>{busy ? tr("Checking the menu…") : takeaway ? tr("Review takeaway message") : delivery ? tr("Review delivery message") : tr("Review dine-in message")}</button>
      )}
      <p className="text-xs">{tr("Opening WhatsApp prepares a draft. You still need to send it. Wait for the restaurant to confirm your order in chat.")}</p>
    </form>
  );
}
