import { useMenuCopy } from '../lib/menuCopy';
import { menuTextAttributes } from '../lib/menuLanguage';
import { MenuQuantityControls } from './MenuQuantityControls';
import { DisplayOfferPrice, OfferBadge } from './MenuOffers';
import React from 'react';
import { MenuItem } from '../types/menu';
import { DishCardPhoto } from './DishCardPhoto';
import { Box } from 'lucide-react';
import { DishFavoriteButton } from './DishFavoriteButton';

interface MenuItemCardProps {
  item: MenuItem;
  currency: string;
  onClick: () => void;
  quantity?: number;
  onAddToCart?: (item: MenuItem) => void;
  onUpdateQuantity?: (id: string | number, newQuantity: number) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (item: MenuItem) => void;
}

export const MenuItemCard: React.FC<MenuItemCardProps> = ({
  item,
  currency,
  onClick,
  quantity = 0,
  onAddToCart,
  onUpdateQuantity,
  isFavorite = false,
  onToggleFavorite,
}) => {
  const tr = useMenuCopy();
  const has3D = Boolean(item.glb_path && item.glb_path.trim() !== '');

  return (
    <article
      className="relative bg-[#FFFFFF] dark:bg-[#1A201B] rounded-2xl border border-[#E6E2D8] dark:border-[#2F3B32] p-3.5 flex items-center justify-between gap-3.5 transition-all active:scale-[0.99] cursor-pointer hover:border-[#C5A059]/60 dark:hover:border-[#C5A059]/60 shadow-xs min-h-[96px] text-start select-none group"
    >
      <button type="button" onClick={onClick} aria-label={tr('View details for {dish}', {dish: item.name})} className="absolute inset-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] cursor-pointer" />
      {/* Details */}
      <div className="pointer-events-none flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
        <div>
          <div className="flex min-w-0 items-start gap-2 mb-1" data-dish-title-row>
            <h3 className="min-w-0 flex-1 py-1 text-base font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading leading-tight break-words [overflow-wrap:anywhere] group-hover:text-[#283618] dark:group-hover:text-[#EADCB9] transition-colors">
              <bdi {...menuTextAttributes(item.name, item.name_ur)}>{item.name}</bdi>
            </h3>
            {onToggleFavorite && <DishFavoriteButton name={item.name} pressed={isFavorite} onToggle={() => onToggleFavorite(item)} />}
          </div>
          {item.description && (
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] line-clamp-2 leading-relaxed font-normal">
              <bdi {...menuTextAttributes(item.description, item.description_ur)}>{item.description}</bdi>
            </p>
          )}

          {(item.portion_size || (typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0)) && (
            <div className="flex items-center gap-1.5 text-xs text-[#636D64] dark:text-[#9BA69C] mt-1 font-medium">
              {item.portion_size && <span>{item.portion_size}</span>}
              {item.portion_size && typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0 && <span>•</span>}
              {typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0 && (
                <span>~{item.preparation_time_minutes} min prep</span>
              )}
            </div>
          )}
        </div>

        <div className="pt-2 flex flex-wrap items-end gap-x-2 gap-y-1.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-1 text-sm font-extrabold text-[#735524] dark:text-[#C5A059] sm:text-base">
              <DisplayOfferPrice price={Number(item.price)} offer={item.offer} />
            </div>
            {item.offer?.title && <div className="mt-1"><OfferBadge title={item.offer.title} /></div>}
          </div>

          {/* Local Order Preview Cart Control */}
          {onAddToCart && onUpdateQuantity && <div className="ms-auto"><MenuQuantityControls item={item} quantity={quantity} onAdd={onAddToCart} onUpdate={onUpdateQuantity} /></div>}
        </div>
      </div>

      {/* Dish Photo / Clean Placeholder */}
      <div className="pointer-events-none relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] shrink-0">
        <DishCardPhoto posterPath={item.poster_path} />

        {has3D && (
          <div title={tr("Interactive 3D model available")} className="absolute bottom-1 end-1 bg-[#182019]/85 text-[#EADCB9] border border-[#C5A059]/40 p-1 rounded-md backdrop-blur-xs">
            <Box aria-hidden="true" className="w-3.5 h-3.5 text-[#C5A059]" />
            <span className="sr-only">{tr("Interactive 3D model available")}</span>
          </div>
        )}
      </div>
    </article>
  );
};
