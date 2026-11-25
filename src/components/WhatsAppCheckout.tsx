import { useState } from 'react';
import { buildWhatsAppOrderLink, formatOrderMessage, orderingModes, type ActiveOrdering, type OrderingMode } from '../lib/whatsappOrder';
import type { CartItem } from '../types/cart';

type Props = {
  ordering: ActiveOrdering;
  restaurant: string;
  items: CartItem[];
  table: string | null;
  onReview?: () => Promise<string | null>;
};

const control = 'min-h-11 w-full rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm';

export function WhatsAppCheckout({ ordering, restaurant, items, table, onReview }: Props) {
  const defaultMode = table && ordering.modes.includes('dine_in') ? 'dine_in' : ordering.modes[0];
  const [mode, setMode] = useState<OrderingMode>(defaultMode);
  const [instructions, setInstructions] = useState('');
  const [reviewed, setReviewed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const selected = ordering.modes.includes(mode) ? mode : defaultMode;
  const message = formatOrderMessage({ restaurant, mode: selected, table, items, instructions });
  const href = buildWhatsAppOrderLink(ordering.phone, message);
  const isReviewed = reviewed === href && href !== null;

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
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Order type</span>
        <select className={control} value={selected} onChange={event => { setReviewed(null); setMode(event.target.value as OrderingMode); }}>
          {ordering.modes.map(option => <option className="text-black" key={option} value={option}>{orderingModes[option]}</option>)}
        </select>
      </label>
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
      <p className="text-xs">Send the message in WhatsApp and wait for the restaurant to confirm your order.</p>
    </section>
  );
}
