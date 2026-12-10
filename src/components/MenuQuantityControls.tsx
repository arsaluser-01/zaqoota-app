import { useMenuCopy } from '../lib/menuCopy';
import React, { useLayoutEffect, useRef } from 'react';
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
  const buttonClass = 'w-11 h-11 shrink-0 rounded-lg flex items-center justify-center text-[#283618] dark:text-[#EADCB9] hover:bg-[#EAE5DC] dark:hover:bg-[#2F3B32] focus-visible:outline-2 focus-visible:outline-[#C5A059] cursor-pointer';
  return <div className="relative z-10 pointer-events-auto shrink-0">
    {quantity > 0 ? <div className="flex items-center bg-[#F3EFEA] dark:bg-[#242D26] border border-[#C5A059]/50 rounded-xl shadow-2xs">
      <button type="button" className={buttonClass} aria-label={tr('Decrease {dish} quantity', {dish: item.name})} onClick={() => { if (quantity === 1) focusAfterChange.current = 'add'; onUpdate(item.id, quantity - 1); }}>
        {quantity === 1 ? <Trash2 className="w-4 h-4 text-rose-500" /> : <Minus className="w-4 h-4" />}
      </button>
      <span className="min-w-5 px-0.5 text-center text-sm font-bold tabular-nums">{quantity}</span>
      <button ref={increaseRef} type="button" className={buttonClass} aria-label={tr('Increase {dish} quantity', {dish: item.name})} onClick={() => onUpdate(item.id, quantity + 1)}><Plus className="w-4 h-4" /></button>
    </div> : <button ref={addRef} type="button" onClick={() => { focusAfterChange.current = 'increase'; onAdd(item); }} aria-label={tr('Add {dish} to order preview', {dish: item.name})} className="min-h-11 min-w-11 px-3 bg-[#F3EFEA] hover:bg-[#EAE5DC] dark:bg-[#242D26] dark:hover:bg-[#2F3B32] text-[#283618] dark:text-[#EADCB9] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-xl text-sm font-bold flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#C5A059] cursor-pointer"><Plus className="w-4 h-4 text-[#C5A059]" />{tr("Add")}</button>}
  </div>;
}
