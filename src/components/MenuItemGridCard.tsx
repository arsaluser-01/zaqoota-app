import { MenuQuantityControls } from './MenuQuantityControls';
import { DisplayOfferPrice, OfferBadge } from './MenuOffers';
import React, { useState } from 'react';
import { MenuItem } from '../types/menu';
import { getPosterUrl } from '../lib/supabase';
import { Box, Heart, ImageOff } from 'lucide-react';

interface MenuItemGridCardProps {
  item: MenuItem;
  currency: string;
  onClick: () => void;
  quantity?: number;
  onAddToCart?: (item: MenuItem) => void;
  onUpdateQuantity?: (id: string | number, newQuantity: number) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (item: MenuItem) => void;
}

export const MenuItemGridCard: React.FC<MenuItemGridCardProps> = ({
  item,
  currency,
  onClick,
  quantity = 0,
  onAddToCart,
  onUpdateQuantity,
  isFavorite = false,
  onToggleFavorite,
}) => {
  const [imgError, setImgError] = useState(false);
  const posterUrl = getPosterUrl(item.poster_path);
  const has3D = Boolean(item.glb_path && item.glb_path.trim() !== '');


  return (
    <article
      className="relative bg-[#FFFFFF] dark:bg-[#1A201B] rounded-2xl border border-[#E6E2D8] dark:border-[#2F3B32] p-2.5 sm:p-3 flex flex-col justify-between transition-all active:scale-[0.99] cursor-pointer hover:border-[#C5A059]/60 dark:hover:border-[#C5A059]/60 shadow-xs text-left select-none group"
    >
      <button type="button" onClick={onClick} aria-label={`View details for ${item.name}`} className="absolute inset-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] cursor-pointer" />
      {onToggleFavorite && <button type="button" aria-label={`${isFavorite ? 'Remove' : 'Save'} ${item.name} ${isFavorite ? 'from' : 'to'} favorites`} aria-pressed={isFavorite} onClick={() => onToggleFavorite(item)} className="absolute right-2 top-2 z-10 grid min-h-11 min-w-11 place-items-center rounded-full border border-[#E6E2D8] bg-white/95 text-[#7A5645] shadow-sm hover:border-[#C5A059] focus-visible:outline-2 focus-visible:outline-[#C5A059] dark:border-[#2F3B32] dark:bg-[#1A201B]/95 dark:text-[#EADCB9]">
        <Heart aria-hidden="true" className={`h-5 w-5 ${isFavorite ? 'fill-[#C5A059] text-[#88621E] dark:text-[#EADCB9]' : ''}`} />
      </button>}
      <div className="pointer-events-none">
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
        <h3 className="text-sm sm:text-base font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading leading-tight break-words [overflow-wrap:anywhere] group-hover:text-[#283618] dark:group-hover:text-[#EADCB9] transition-colors">
          <bdi>{item.name}</bdi>
        </h3>

        {item.description && (
          <p className="text-xs text-[#636D64] dark:text-[#9BA69C] line-clamp-2 mt-1 leading-snug font-normal">
            <bdi>{item.description}</bdi>
          </p>
        )}

        {(item.portion_size || (typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0)) && (
          <div className="flex items-center gap-1 text-xs text-[#636D64] dark:text-[#9BA69C] mt-1 font-medium flex-wrap break-words">
            {item.portion_size && <span>{item.portion_size}</span>}
            {item.portion_size && typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0 && <span>•</span>}
            {typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0 && (
              <span>~{item.preparation_time_minutes}m</span>
            )}
          </div>
        )}
      </div>

      {/* Bottom Price & Add Control */}
      <div className="pt-2 mt-2 border-t border-[#E6E2D8]/60 dark:border-[#2F3B32]/60 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs sm:text-sm font-extrabold text-[#9E7B35] dark:text-[#C5A059] font-heading">
          <DisplayOfferPrice price={Number(item.price)} offer={item.offer} /> <OfferBadge title={item.offer?.title} />
        </span>

        {/* Local Order Preview Cart Control */}
        {onAddToCart && onUpdateQuantity && <MenuQuantityControls item={item} quantity={quantity} onAdd={onAddToCart} onUpdate={onUpdateQuantity} />}
      </div>
    </article>
  );
};
