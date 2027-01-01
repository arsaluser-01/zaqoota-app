import { useMenuCopy } from '../lib/menuCopy';
import { useLayoutEffect, useRef } from 'react';
import { Plus, Minus, Trash2 } from 'lucide-react';
import { MenuItem } from '../types/menu';
interface Props { item: MenuItem; quantity: number; onAdd: (item: MenuItem) => void; onUpdate: (id: string | number, quantity: number) => void; }
export function MenuQuantityControls({ item, quantity, onAdd, onUpdate }: Props) {
  const tr = useMenuCopy();
  const addRef = useRef<HTMLButtonElement>(null);
  const increaseRef = useRef<HTMLButtonElement>(null);
  const focusAfterChange = useRef<'add' | 'increase' | null>(null);
  useLayoutEffect(() => {
    if (focusAfterChange.current === 'add' && quantity === 0) { addRef.current?.focus({ preventScroll: true }); focusAfterChange.current = null; }
    if (focusAfterChange.current === 'increase' && quantity > 0) { increaseRef.current?.focus({ preventScroll: true }); focusAfterChange.current = null; }
  }, [quantity]);
  const buttonClass = 'size-11 shrink-0 rounded-lg flex items-center justify-center text-olive-deep dark:text-brass-light hover:bg-[#EAE5DC] dark:hover:bg-night-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81] cursor-pointer';
  return <div className="relative z-10 pointer-events-auto shrink-0">
    {quantity > 0 ? <div className="animate-scale-up flex items-center bg-paper-subtle dark:bg-night-subtle border border-brass/50 rounded-xl shadow-2xs">
      <button type="button" className={buttonClass} aria-label={tr('Decrease {dish} quantity', {dish: item.name})} onClick={() => { if (quantity === 1) focusAfterChange.current = 'add'; onUpdate(item.id, quantity - 1); }}>
        {quantity === 1 ? <Trash2 aria-hidden="true" className="w-4 h-4 text-rose-500" /> : <Minus aria-hidden="true" className="w-4 h-4" />}
      </button>
      <span key={quantity} className="animate-pop min-w-5 px-0.5 text-center text-sm font-bold tabular-nums">{quantity}</span>
      <button ref={increaseRef} type="button" className={buttonClass} aria-label={tr('Increase {dish} quantity', {dish: item.name})} onClick={() => onUpdate(item.id, quantity + 1)}><Plus aria-hidden="true" className="w-4 h-4" /></button>
    </div> : <button ref={addRef} type="button" onClick={() => { focusAfterChange.current = 'increase'; onAdd(item); }} aria-label={tr('Add {dish} to order preview', {dish: item.name})} className="group/add grid size-11 shrink-0 place-items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81] cursor-pointer"><span className="fl-action-swatch grid size-8 place-items-center rounded-[10px] border border-paper-border bg-paper-subtle text-olive-deep group-hover/add:bg-[#EAE5DC] dark:border-night-border dark:bg-night-subtle dark:text-brass-light dark:group-hover/add:bg-night-border"><Plus aria-hidden="true" className="size-3.5" /></span></button>}
  </div>;
}
