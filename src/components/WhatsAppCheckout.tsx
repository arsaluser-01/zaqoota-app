import { useEffect, useState } from 'react';
import { buildWhatsAppOrderLink, formatOrderMessage, orderingModes, type ActiveOrdering, type OrderingMode } from '../lib/whatsappOrder';
import type { CartItem } from '../types/cart';
import { Bike, ShoppingBag, UtensilsCrossed } from 'lucide-react';

type Props = {
  ordering: ActiveOrdering;
  restaurant: string;
  items: CartItem[];
  table: string | null;
  onReview?: () => Promise<string | null>;
  pricesUnverified?: boolean;
};

const control = 'min-h-11 w-full rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm';
const modeIcons = { dine_in: UtensilsCrossed, takeaway: ShoppingBag, delivery: Bike };

export function WhatsAppCheckout({ ordering, restaurant, items, table, onReview, pricesUnverified = false }: Props) {
  const defaultMode = table && ordering.modes.includes('dine_in') ? 'dine_in' : ordering.modes[0];
  const [mode, setMode] = useState<OrderingMode>(defaultMode);
  const [instructions, setInstructions] = useState('');
  const [reviewed, setReviewed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const selected = ordering.modes.includes(mode) ? mode : defaultMode;
  const message = formatOrderMessage({ restaurant, mode: selected, table, items, instructions });
  const href = buildWhatsAppOrderLink(ordering.phone, message);
  const isReviewed = !pricesUnverified && reviewed === href && href !== null;
  useEffect(() => {
    if (pricesUnverified) setReviewed(null);
  }, [pricesUnverified]);

  async function review() {
    if (!href) return;
    setBusy(true);
    setNotice('');
    try {
      const problem = await onReview?.();
      if (problem) setNotice(problem);
      else setReviewed(href);
    } catch {
      setNotice('Could not check the latest menu. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="WhatsApp ordering" className="space-y-3 rounded-xl border border-[#C5A059]/45 p-3">
      <fieldset className="space-y-2 text-sm">
        <legend className="font-semibold">How would you like to order?</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Order type">
          {ordering.modes.map(option => {
            const Icon = modeIcons[option];
            const checked = selected === option;
            return <label key={option} className={`flex min-h-[60px] cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors ${checked
              ? 'border-[#C5A059] bg-[#C5A059]/15 ring-1 ring-[#C5A059]/40'
              : 'border-current/15 bg-transparent hover:border-[#C5A059]/50'}`}>
              <input type="radio" name="ordering-mode" value={option} checked={checked} className="h-4 w-4 accent-[#C5A059]"
                onChange={() => { setReviewed(null); setMode(option); }} />
              <Icon className="h-5 w-5 shrink-0 text-[#9E7B35] dark:text-[#C5A059]" aria-hidden="true" />
              <span className="min-w-0"><span className="block font-bold">{orderingModes[option]}</span>
                <span className="block text-xs text-[#636D64] dark:text-[#9BA69C]">{option === 'dine_in' ? table ? `For Table ${table}` : 'Confirm table details in chat' : option === 'takeaway' ? 'Arrange pickup details in chat' : 'Share delivery details in chat'}</span></span>
            </label>;
          })}
        </div>
      </fieldset>
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Order instructions (optional)</span>
        <textarea className={control} rows={2} maxLength={500} value={instructions}
          placeholder={selected === 'delivery' ? 'Add delivery details for the restaurant' : 'Example: Less spicy, please'}
          onChange={event => { setReviewed(null); setInstructions(event.target.value); }} />
      </label>
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {isReviewed ? (
        <>
          <p className="text-sm font-semibold">Review your WhatsApp message</p>
          <p className="whitespace-pre-wrap break-words text-sm">{message}</p>
          {onReview ? (
            <a href={href} target="_blank" rel="noopener noreferrer"
              className="flex min-h-11 items-center justify-center rounded-xl bg-[#283618] px-3 text-sm font-bold text-white dark:bg-[#C5A059] dark:text-[#131714]">
              Open WhatsApp
            </a>
          ) : <p className="text-sm">Preview only</p>}
        </>
      ) : (
        <button type="button" className={control + ' font-bold disabled:opacity-50'} disabled={busy}
          onClick={() => void review()}>{busy ? 'Checking the menu…' : 'Review WhatsApp order'}</button>
      )}
      <p className="text-xs">Opening WhatsApp only prepares a message. Nothing is submitted or confirmed until you send it and the restaurant replies.</p>
    </section>
  );
}
