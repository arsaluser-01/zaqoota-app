import { useId, useRef } from 'react';
import { formatPrice } from '../lib/currency';
import { getPosterUrl } from '../lib/supabase';
import type { Recommendation } from '../lib/recommendations';
import type { MenuItem } from '../types/menu';
import { MenuQuantityControls } from './MenuQuantityControls';

export function Recommendations({ title, suggestions, onAdd, onUpdate, onViewUpgrade }: {
  title: string;
  suggestions: Recommendation[];
  onAdd?: (item: MenuItem) => void;
  onUpdate?: (id: string | number, quantity: number) => void;
  onViewUpgrade?: (id: string) => void;
}) {
  const label = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  if (!suggestions.length) return null;

  function add(item: MenuItem) {
    const dialog = heading.current?.closest('dialog');
    onAdd?.(item);
    requestAnimationFrame(() => {
      const next = heading.current ?? dialog?.querySelector<HTMLElement>('[data-cart-close], [aria-label="Close dish details"]');
      next?.focus({ preventScroll: true });
    });
  }

  return <section aria-labelledby={label} className="min-w-0 space-y-2 rounded-2xl border border-[#C5A059]/40 p-3">
    <h3 id={label} ref={heading} tabIndex={-1} className="font-bold">{title}</h3>
    <ul className="space-y-2">
      {suggestions.map(suggestion => {
        if (suggestion.kind === 'upgrade') {
          const quote = suggestion.quote;
          return <li key={'bundle:' + quote.id} className="space-y-1 rounded-xl border border-current/20 p-2">
            <p className="text-xs font-semibold">Upgrade to a meal</p>
            <p className="break-words font-semibold">{quote.name}</p>
            <p className="text-sm">{formatPrice(quote.price)} · Save {formatPrice(quote.savings)}</p>
            {onViewUpgrade && <button type="button" onClick={() => onViewUpgrade(quote.id)}
              className="min-h-11 rounded-lg border border-current/25 px-3 text-sm">View meal bundle</button>}
          </li>;
        }
        const item = suggestion.item;
        const poster = getPosterUrl(item.poster_path);
        return <li key={'dish:' + item.id} className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-current/20 p-2">
          {poster && <img src={poster} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md object-cover" />}
          <div className="min-w-[5rem] flex-1">
            <p className="break-words text-sm font-semibold">{item.name}</p>
            <p className="text-sm">{formatPrice(item.price)}</p>
          </div>
          {onAdd && onUpdate && <MenuQuantityControls item={item} quantity={0} onAdd={add} onUpdate={onUpdate} />}
        </li>;
      })}
    </ul>
  </section>;
}
