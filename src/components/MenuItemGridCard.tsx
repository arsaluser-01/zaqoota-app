import React, { useState } from 'react';
import { MenuItem } from '../types/menu';
import { getPosterUrl } from '../lib/supabase';
import { Box, ImageOff, Plus, Minus, Trash2 } from 'lucide-react';

interface MenuItemGridCardProps {
  item: MenuItem;
  currency: string;
  onClick: () => void;
  quantity?: number;
  onAddToCart?: (item: MenuItem) => void;
  onUpdateQuantity?: (id: string | number, newQuantity: number) => void;
}

export const MenuItemGridCard: React.FC<MenuItemGridCardProps> = ({
  item,
  currency,
  onClick,
  quantity = 0,
  onAddToCart,
  onUpdateQuantity,
}) => {
  const [imgError, setImgError] = useState(false);
  const posterUrl = getPosterUrl(item.poster_path);
  const has3D = Boolean(item.glb_path && item.glb_path.trim() !== '');

  const formattedPrice =
    typeof item.price === 'number'
      ? `${currency}${item.price.toFixed(2)}`
      : `${currency}${item.price}`;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className="bg-[#FFFFFF] dark:bg-[#1A201B] rounded-2xl border border-[#E6E2D8] dark:border-[#2F3B32] p-2.5 sm:p-3 flex flex-col justify-between transition-all active:scale-[0.99] cursor-pointer hover:border-[#C5A059]/60 dark:hover:border-[#C5A059]/60 shadow-xs text-left select-none group"
    >
      <div>
        {/* Top Dish Photo */}
        <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] mb-2.5">
          {posterUrl && !imgError ? (
            <img
              src={posterUrl}
              alt={item.name}
              loading="lazy"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-[#636D64] dark:text-[#9BA69C] p-2 text-center bg-[#F3EFEA] dark:bg-[#242D26]">
              <ImageOff className="w-6 h-6 stroke-[1.5] text-[#636D64]/60 dark:text-[#9BA69C]/60" />
              <span className="text-[10px] mt-1 font-medium">No photo</span>
            </div>
          )}

          {/* 3D badge */}
          {has3D && (
            <div className="absolute top-1.5 right-1.5 bg-[#182019]/85 text-[#EADCB9] border border-[#C5A059]/40 px-1.5 py-0.5 rounded-md backdrop-blur-xs flex items-center gap-1 text-[10px] font-bold">
              <Box className="w-2.5 h-2.5 text-[#C5A059]" />
              <span>3D</span>
            </div>
          )}
        </div>

        {/* Dish Title & Description */}
        <h3 className="text-xs sm:text-sm font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading leading-tight truncate group-hover:text-[#283618] dark:group-hover:text-[#EADCB9] transition-colors">
          {item.name}
        </h3>

        {item.description && (
          <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C] line-clamp-2 mt-1 leading-snug font-normal">
            {item.description}
          </p>
        )}

        {(item.portion_size || (typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0)) && (
          <div className="flex items-center gap-1 text-[10px] text-[#636D64] dark:text-[#9BA69C] mt-1 font-medium truncate">
            {item.portion_size && <span>{item.portion_size}</span>}
            {item.portion_size && typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0 && <span>•</span>}
            {typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0 && (
              <span>~{item.preparation_time_minutes}m</span>
            )}
          </div>
        )}
      </div>

      {/* Bottom Price & Add Control */}
      <div className="pt-2 mt-2 border-t border-[#E6E2D8]/60 dark:border-[#2F3B32]/60 flex items-center justify-between gap-1.5">
        <span className="text-xs sm:text-sm font-extrabold text-[#9E7B35] dark:text-[#C5A059] font-heading">
          {formattedPrice}
        </span>

        {/* Local Order Preview Cart Control */}
        {onAddToCart && onUpdateQuantity && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="shrink-0 flex items-center"
          >
            {quantity > 0 ? (
              <div className="flex items-center gap-1 bg-[#F3EFEA] dark:bg-[#242D26] border border-[#C5A059]/50 rounded-lg px-1 py-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateQuantity(item.id, quantity - 1);
                  }}
                  className="w-5 h-5 rounded flex items-center justify-center text-[#283618] dark:text-[#EADCB9] hover:bg-[#EAE5DC] dark:hover:bg-[#2F3B32] cursor-pointer"
                  aria-label={`Decrease ${item.name} quantity`}
                >
                  {quantity === 1 ? (
                    <Trash2 className="w-2.5 h-2.5 text-rose-500" />
                  ) : (
                    <Minus className="w-2.5 h-2.5" />
                  )}
                </button>
                <span className="text-[11px] font-extrabold text-[#1C2520] dark:text-[#F5F2EB] w-3.5 text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateQuantity(item.id, quantity + 1);
                  }}
                  className="w-5 h-5 rounded flex items-center justify-center text-[#283618] dark:text-[#EADCB9] hover:bg-[#EAE5DC] dark:hover:bg-[#2F3B32] cursor-pointer"
                  aria-label={`Increase ${item.name} quantity`}
                >
                  <Plus className="w-2.5 h-2.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToCart(item);
                }}
                className="min-h-[28px] px-2 bg-[#F3EFEA] hover:bg-[#EAE5DC] dark:bg-[#242D26] dark:hover:bg-[#2F3B32] text-[#283618] dark:text-[#EADCB9] border border-[#E6E2D8] dark:border-[#2F3B32] hover:border-[#C5A059]/60 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all active:scale-95 shadow-2xs"
                aria-label={`Add ${item.name} to order preview`}
              >
                <Plus className="w-3 h-3 text-[#C5A059]" />
                <span>Add</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
