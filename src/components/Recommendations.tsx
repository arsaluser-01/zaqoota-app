import { useId, useRef } from 'react';
import { menuTextAttributes, type MenuLanguage } from '../lib/menuLanguage';
import { formatPrice } from '../lib/currency';
import { getPosterUrl } from '../lib/supabase';
import type { Recommendation } from '../lib/recommendations';
import type { MenuItem } from '../types/menu';
import { MenuQuantityControls } from './MenuQuantityControls';

export function Recommendations({ title, suggestions, onAdd, onUpdate, onChooseUpgrade, upgradeMode = 'add', language = 'original' }: {
  title: string;
  suggestions: Recommendation[];
  onAdd?: (item: MenuItem) => void;
  onUpdate?: (id: string | number, quantity: number) => void;
  onChooseUpgrade?: (id: string) => void;
  upgradeMode?: 'add' | 'replace';
  language?: MenuLanguage;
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

  function chooseUpgrade(id: string, trigger: HTMLButtonElement) {
    const focused = document.activeElement === trigger;
    const dialog = trigger.closest('dialog');
    onChooseUpgrade?.(id);
    if (!focused) return;
    requestAnimationFrame(() => {
      // Only recover focus if the chosen action disappeared and focus did not move elsewhere.
      if (trigger.isConnected || document.activeElement !== document.body) return;
      if (dialog && (!dialog.isConnected || !dialog.open)) return;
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
            {quote.contents?.length ? <ul className="space-y-0.5 text-xs text-[#636D64] dark:text-[#9BA69C]">{quote.contents.map((part, index) => <li key={`${part.id}-${index}`}>{part.quantity} × {part.name}</li>)}</ul> : null}
            {onChooseUpgrade && <><p className="text-xs">{upgradeMode === 'replace'
              ? 'Your matching loose items will be replaced with this bundle. Review the updated total before ordering.'
              : 'Add this bundle as one item, then review the updated total before ordering.'}</p><button type="button" onClick={event => chooseUpgrade(quote.id, event.currentTarget)}
              className="min-h-11 w-full rounded-lg bg-[#283618] px-3 text-sm font-bold text-white dark:bg-[#C5A059] dark:text-[#131714]">{upgradeMode === 'replace' ? 'Replace matching items' : 'Add meal bundle'}</button></>}
          </li>;
        }
        const item = suggestion.item;
        const name = language === 'ur' ? item.name_ur?.trim() || item.name : item.name;
        const poster = getPosterUrl(item.poster_path);
        return <li key={'dish:' + item.id} className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-current/20 p-2">
          {poster && <img src={poster} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md object-cover" />}
          <div className="min-w-[5rem] flex-1">
            <p className="break-words text-sm font-semibold" {...menuTextAttributes(name, item.name_ur)}>{name}</p>
            <p className="text-sm">{formatPrice(item.price)}</p>
          </div>
          {onAdd && onUpdate && <MenuQuantityControls item={name === item.name ? item : { ...item, name }} quantity={0} onAdd={() => add(item)} onUpdate={onUpdate} />}
        </li>;
      })}
    </ul>
  </section>;
}
