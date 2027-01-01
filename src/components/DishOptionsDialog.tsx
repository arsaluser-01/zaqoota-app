import { activateModal } from '../lib/modalLifecycle';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { DishOptionSelections, MenuItem } from '../types/menu';
import { formatPrice } from '../lib/currency';
import { discountedDishBasePrice, dishDiscountRule, resolveDishOptionPrice } from '../lib/dishOptions';

interface DishOptionsDialogProps {
  item: MenuItem | null;
  quantity?: number;
  onClose: () => void;
  onAdd: (item: MenuItem, selections: DishOptionSelections, quantity: number) => void;
}

const initialSelections = (item: MenuItem | null): DishOptionSelections => Object.fromEntries(
  (item?.order_options ?? []).filter(group => group.is_available && group.required)
    .map(group => [group.id, group.choices.find(choice => choice.is_available) ? [group.choices.find(choice => choice.is_available)!.id] : []]),
);

export const DishOptionsDialog: React.FC<DishOptionsDialogProps> = ({ item, quantity = 1, onClose, onAdd }) => {
  const [selections, setSelections] = useState<DishOptionSelections>(() => initialSelections(item));
  useEffect(() => setSelections(initialSelections(item)), [item]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = Boolean(item);
  useEffect(() => {
    if (!isOpen || !dialogRef.current) return;
    return activateModal(dialogRef.current, '[data-options-close]');
  }, [isOpen]);

  const rule = item ? dishDiscountRule(item.offer, item.price) : 1;
  const resolved = useMemo(() => {
    if (!item) return null;
    try { return resolveDishOptionPrice(item.offer?.original ?? item.price, item.order_options ?? [], selections, rule); }
    catch { return null; }
  }, [rule, item, selections]);
  if (!item) return null;

  const toggle = (groupId: string, choiceId: string, max: number) => {
    setSelections(previous => {
      const current = previous[groupId] ?? [];
      const next = current.includes(choiceId)
        ? current.filter(id => id !== choiceId)
        : max === 1 ? [choiceId] : current.length < max ? [...current, choiceId] : current;
      return { ...previous, [groupId]: next };
    });
  };

  return (
    <dialog ref={dialogRef} aria-labelledby="dish-options-title"
      className="mx-auto mb-2 mt-auto max-h-[92dvh] w-[calc(100%-1rem)] max-w-lg overflow-hidden rounded-3xl border border-[#D8C28F]/40 bg-paper-base p-0 text-ink shadow-2xl backdrop:bg-night-base/70 backdrop:backdrop-blur-sm dark:bg-night-panel dark:text-cream sm:m-auto"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onPointerDown={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      }}>

        <header className="flex items-start justify-between gap-3 border-b border-paper-border p-4 dark:border-night-border">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-[#8A6C31]">Customize this dish</p><h2 id="dish-options-title" className="mt-1 text-xl font-bold">{item.name}</h2></div>
          <button type="button" data-options-close aria-label="Close options" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
        </header>
        <div className="max-h-[calc(92dvh-9rem)] space-y-4 overflow-y-auto p-4">
          {(item.order_options ?? []).filter(group => group.is_available).map(group => (
            <fieldset key={group.id} className="space-y-2 rounded-2xl border border-paper-border p-3 dark:border-night-border">
              <legend className="px-1 text-sm font-bold">{group.name}{group.required ? ' · Required' : ' · Optional'}</legend>
              {group.choices.filter(choice => choice.is_available).map(choice => {
                const checked = selections[group.id]?.includes(choice.id) ?? false;
                const displayPrice = group.kind === 'size'
                  ? discountedDishBasePrice(Number(choice.price_override), rule)
                  : Number(choice.price_adjustment ?? 0);
                return <label key={choice.id} className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 ${checked ? 'border-brass bg-brass/10' : 'border-paper-border dark:border-night-border'}`}>
                  <span className="flex items-center gap-3"><input type="checkbox" checked={checked} onChange={() => toggle(group.id, choice.id, group.max_select)} className="h-5 w-5 accent-brass-deep" /><span className="font-semibold">{choice.name}</span></span>
                  <span className="text-sm font-semibold">{group.kind === 'size' ? formatPrice(displayPrice) : displayPrice > 0 ? `+ ${formatPrice(displayPrice)}` : 'Included'}</span>
                </label>;
              })}
              {group.kind === 'modifier' && <p className="text-xs text-ink-muted dark:text-cream-muted">Choose up to {group.max_select}.</p>}
            </fieldset>
          ))}
          {resolved && <div className="rounded-xl bg-night-panel px-4 py-3 text-right text-cream dark:bg-[#28332A]">{quantity > 1 ? <>
            <span className="mr-2 text-xs text-[#C8D1C7]">{quantity} × {formatPrice(resolved.unitPrice)}</span>
            <strong className="text-lg text-[#D9B56B]">{formatPrice(resolved.unitPrice * quantity)}</strong>
          </> : <>
            <span className="mr-2 text-xs text-[#C8D1C7]">Estimated each</span>
            <strong className="text-lg text-[#D9B56B]">{formatPrice(resolved.unitPrice)}</strong>
          </>}</div>}
        </div>
        <footer className="border-t border-paper-border p-4 dark:border-night-border">
          <button type="button" disabled={!resolved} onClick={() => resolved && onAdd(item, selections, quantity)} className="min-h-12 w-full rounded-xl bg-brass px-4 font-bold text-night-base disabled:cursor-not-allowed disabled:opacity-50">{quantity > 1 ? `Add ${quantity} to order preview` : 'Add to order preview'}</button>
        </footer>
    </dialog>
  );
};
