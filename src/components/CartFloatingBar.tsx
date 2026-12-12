import { useMenuCopy } from '../lib/menuCopy';
import { formatPrice } from '../lib/currency';
import React from 'react';
import { ShoppingBag, ArrowRight } from 'lucide-react';

interface CartFloatingBarProps {
  totalCount: number;
  totalAmount: number;
  currency: string;
  onOpenCart: () => void;
}

export const CartFloatingBar: React.FC<CartFloatingBarProps> = ({
  totalCount,
  totalAmount,
  currency,
  onOpenCart,
}) => {
  const tr = useMenuCopy();
  if (totalCount <= 0) return null;

  return (
    <aside
      aria-label={tr("Order selection summary")}
      className="fixed bottom-4 left-4 right-4 max-w-md mx-auto lg:left-auto lg:right-8 lg:w-96 lg:mx-0 z-40 animate-fade-in"
    >
      <button
        type="button"
        onClick={onOpenCart}
        className="fl-primary w-full min-h-[52px] bg-[#283618] dark:bg-[#C5A059] text-[#FAF8F5] dark:text-[#131714] border border-[#C5A059]/40 dark:border-[#C5A059] rounded-2xl px-4 py-2.5 shadow-xl flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-all hover:bg-[#354720] dark:hover:bg-[#B88A3B]"
      >
        <div className="flex items-center gap-3">
          <div className="relative w-8 h-8 rounded-xl bg-[#FAF8F5]/15 dark:bg-[#131714]/15 flex items-center justify-center">
            <ShoppingBag className="w-4 h-4 text-[#FAF8F5] dark:text-[#131714]" />
            <span className="absolute -top-1 -right-1 bg-[#C5A059] dark:bg-[#283618] text-[#131714] dark:text-[#FAF8F5] text-[10px] font-extrabold w-4 h-4 rounded-full flex items-center justify-center border border-[#FAF8F5] dark:border-[#131714]">
              {totalCount}
            </span>
          </div>
          <div className="text-start">
            <p className="text-xs font-bold leading-tight">{tr("Order Preview")}</p>
            <p className="text-[11px] opacity-80 leading-tight">
              {tr(totalCount === 1 ? '{count} item selected' : '{count} items selected', {count: totalCount})}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm font-extrabold font-heading">
            {formatPrice(totalAmount)}
          </span>
          <ArrowRight className="w-4 h-4 rtl:rotate-180" />
        </div>
      </button>
    </aside>
  );
};
