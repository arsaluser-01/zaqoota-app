import React, { useState } from 'react';
import { MenuItem } from '../types/menu';
import { getPosterUrl } from '../lib/supabase';
import { Box, ImageOff, Plus, Minus, Trash2 } from 'lucide-react';

interface MenuItemCardProps {
  item: MenuItem;
  currency: string;
  onClick: () => void;
  quantity?: number;
  onAddToCart?: (item: MenuItem) => void;
  onUpdateQuantity?: (id: string | number, newQuantity: number) => void;
}

export const MenuItemCard: React.FC<MenuItemCardProps> = ({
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
      className="bg-[#FFFFFF] dark:bg-[#1A201B] rounded-2xl border border-[#E6E2D8] dark:border-[#2F3B32] p-3.5 flex items-center justify-between gap-3.5 transition-all active:scale-[0.99] cursor-pointer hover:border-[#C5A059]/60 dark:hover:border-[#C5A059]/60 shadow-xs min-h-[96px] text-left select-none group"
    >
      {/* Details */}
      <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h3 className="text-base font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading leading-tight truncate group-hover:text-[#283618] dark:group-hover:text-[#EADCB9] transition-colors">
              {item.name}
            </h3>
            {/* Small 3D badge only when glb_path exists */}
            {has3D && (
              <span
                className="inline-flex items-center gap-1 bg-[#283618] dark:bg-[#242D26] text-[#FAF8F5] dark:text-[#EADCB9] border border-[#C5A059]/40 text-[10px] font-bold px-1.5 py-0.5 rounded tracking-wider shrink-0"
                title="Interactive 3D model available"
              >
                <Box className="w-2.5 h-2.5 text-[#C5A059]" />
                3D
              </span>
            )}
          </div>
          {item.description && (
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] line-clamp-2 leading-relaxed font-normal">
              {item.description}
            </p>
          )}

          {(item.portion_size || (typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0)) && (
            <div className="flex items-center gap-1.5 text-[10px] text-[#636D64] dark:text-[#9BA69C] mt-1 font-medium">
              {item.portion_size && <span>{item.portion_size}</span>}
              {item.portion_size && typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0 && <span>•</span>}
              {typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0 && (
                <span>~{item.preparation_time_minutes} min prep</span>
              )}
            </div>
          )}
        </div>

        <div className="pt-2 flex items-center justify-between gap-2">
          <span className="text-sm sm:text-base font-extrabold text-[#9E7B35] dark:text-[#C5A059] font-heading">
            {formattedPrice}
          </span>

          {/* Local Order Preview Cart Control */}
          {onAddToCart && onUpdateQuantity && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="shrink-0 flex items-center"
            >
              {quantity > 0 ? (
                <div className="flex items-center gap-1.5 bg-[#F3EFEA] dark:bg-[#242D26] border border-[#C5A059]/50 rounded-xl px-1.5 py-1 shadow-2xs">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateQuantity(item.id, quantity - 1);
                    }}
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-[#283618] dark:text-[#EADCB9] hover:bg-[#EAE5DC] dark:hover:bg-[#2F3B32] cursor-pointer transition-colors"
                    aria-label={`Decrease ${item.name} quantity`}
                  >
                    {quantity === 1 ? (
                      <Trash2 className="w-3 h-3 text-rose-500" />
                    ) : (
                      <Minus className="w-3 h-3" />
                    )}
                  </button>
                  <span className="text-xs font-extrabold text-[#1C2520] dark:text-[#F5F2EB] w-4 text-center">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateQuantity(item.id, quantity + 1);
                    }}
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-[#283618] dark:text-[#EADCB9] hover:bg-[#EAE5DC] dark:hover:bg-[#2F3B32] cursor-pointer transition-colors"
                    aria-label={`Increase ${item.name} quantity`}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddToCart(item);
                  }}
                  className="min-h-[32px] px-2.5 bg-[#F3EFEA] hover:bg-[#EAE5DC] dark:bg-[#242D26] dark:hover:bg-[#2F3B32] text-[#283618] dark:text-[#EADCB9] border border-[#E6E2D8] dark:border-[#2F3B32] hover:border-[#C5A059]/60 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition-all active:scale-95 shadow-2xs"
                  aria-label={`Add ${item.name} to order preview`}
                >
                  <Plus className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span>Add</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Dish Photo / Clean Placeholder */}
      <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] shrink-0">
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

        {has3D && (
          <div className="absolute bottom-1 right-1 bg-[#182019]/85 text-[#EADCB9] border border-[#C5A059]/40 p-1 rounded-md backdrop-blur-xs">
            <Box className="w-3.5 h-3.5 text-[#C5A059]" />
          </div>
        )}
      </div>
    </div>
  );
};
