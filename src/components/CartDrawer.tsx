import { formatPrice } from '../lib/currency';
import React from 'react';
import { CartItem } from '../types/cart';
import { getPosterUrl } from '../lib/supabase';
import { X, ShoppingBag, Plus, Minus, Trash2, Utensils, AlertCircle } from 'lucide-react';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  currency: string;
  tableId: string | null;
  onUpdateQuantity: (id: string | number, newQuantity: number) => void;
  onClearCart: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  currency,
  tableId,
  onUpdateQuantity,
  onClearCart,
}) => {
  if (!isOpen) return null;

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce((sum, item) => sum + item.quantity * item.price, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#131714]/60 backdrop-blur-xs transition-opacity"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-[#FAF8F5] dark:bg-[#1A201B] border-t sm:border border-[#E6E2D8] dark:border-[#2F3B32] rounded-t-3xl sm:rounded-3xl max-h-[85vh] flex flex-col shadow-2xl text-[#1C2520] dark:text-[#F5F2EB] overflow-hidden transition-all animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-[#E6E2D8] dark:border-[#2F3B32] flex items-center justify-between bg-[#FFFFFF] dark:bg-[#151A16]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#283618] dark:bg-[#C5A059] text-[#FAF8F5] dark:text-[#131714] flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 id="cart-drawer-title" className="text-base font-extrabold font-heading">
                Order Selection
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#636D64] dark:text-[#9BA69C]">
                  {totalCount} {totalCount === 1 ? 'item' : 'items'}
                </span>
                {tableId && (
                  <span className="text-[10px] font-bold px-1.5 py-0.2 bg-[#F3EFEA] dark:bg-[#242D26] text-[#283618] dark:text-[#EADCB9] border border-[#C5A059]/30 rounded">
                    Table {tableId}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#636D64] hover:text-[#1C2520] dark:text-[#9BA69C] dark:hover:text-[#F5F2EB] hover:bg-[#F3EFEA] dark:hover:bg-[#242D26] cursor-pointer transition-colors"
            aria-label="Close cart preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clear Local-Only Notice Pill */}
        <div className="bg-[#F3EFEA] dark:bg-[#242D26] border-b border-[#E6E2D8] dark:border-[#2F3B32] px-4 py-2.5 flex items-center gap-2 text-xs text-[#283618] dark:text-[#EADCB9]">
          <AlertCircle className="w-4 h-4 text-[#C5A059] shrink-0" />
          <p className="text-[11px] leading-snug">
            <strong>Local Preview:</strong> Selection is saved on this device to help you decide. Show this to your server when ordering. No online payment or backend order is placed.
          </p>
        </div>

        {/* Item List / Empty state */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] flex items-center justify-center mx-auto text-[#636D64] dark:text-[#9BA69C]">
                <Utensils className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold font-heading">Your selection is empty</p>
              <p className="text-xs text-[#636D64] dark:text-[#9BA69C] max-w-xs mx-auto">
                Explore the menu and tap &ldquo;+ Add&rdquo; on dishes you would like to order.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const posterUrl = getPosterUrl(item.poster_path);
              const lineTotal = item.quantity * item.price;
              return (
                <div
                  key={item.id}
                  className="bg-[#FFFFFF] dark:bg-[#151A16] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-2xl p-3 flex items-center justify-between gap-3 shadow-2xs"
                >
                  {/* Photo or icon */}
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] shrink-0 flex items-center justify-center">
                    {posterUrl ? (
                      <img src={posterUrl} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <Utensils className="w-5 h-5 text-[#636D64]/50 dark:text-[#9BA69C]/50" />
                    )}
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold truncate font-heading">{item.name}</h4>
                    <p className="text-xs font-semibold text-[#9E7B35] dark:text-[#C5A059] mt-0.5">
                      {formatPrice(item.price)} each
                    </p>
                  </div>

                  {/* Quantity Stepper & Line Total */}
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-xs font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
                      {formatPrice(lineTotal)}
                    </span>
                    <div className="flex items-center gap-1 bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                        className="w-6 h-6 rounded flex items-center justify-center text-[#283618] dark:text-[#EADCB9] hover:bg-[#EAE5DC] dark:hover:bg-[#2F3B32] cursor-pointer"
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        {item.quantity === 1 ? <Trash2 className="w-3 h-3 text-rose-500" /> : <Minus className="w-3 h-3" />}
                      </button>
                      <span className="w-5 text-center text-xs font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                        className="w-6 h-6 rounded flex items-center justify-center text-[#283618] dark:text-[#EADCB9] hover:bg-[#EAE5DC] dark:hover:bg-[#2F3B32] cursor-pointer"
                        aria-label={`Increase quantity of ${item.name}`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Drawer Footer / Summary */}
        {items.length > 0 && (
          <div className="p-4 border-t border-[#E6E2D8] dark:border-[#2F3B32] bg-[#FFFFFF] dark:bg-[#151A16] space-y-3">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#636D64] dark:text-[#9BA69C]">Estimated Total ({totalCount} items)</span>
              <span className="text-base sm:text-lg font-extrabold text-[#9E7B35] dark:text-[#C5A059] font-heading">
                {formatPrice(totalAmount)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onClearCart}
                className="min-h-[44px] px-3 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] text-xs font-semibold text-[#636D64] dark:text-[#9BA69C] hover:bg-[#F3EFEA] dark:hover:bg-[#242D26] cursor-pointer transition-colors"
              >
                Clear Selection
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-3 bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#B88A3B] text-[#FAF8F5] dark:text-[#131714] font-bold text-xs rounded-xl cursor-pointer transition-all shadow-xs"
              >
                Back to Menu
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
