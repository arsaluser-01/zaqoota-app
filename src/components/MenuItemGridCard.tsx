import { DishQuickFacts } from './DishQuickFacts';
import { useMenuCopy } from '../lib/menuCopy';
import { menuTextAttributes } from '../lib/menuLanguage';
import { MenuQuantityControls } from './MenuQuantityControls';
import { DisplayOfferPrice, OfferBadge } from './MenuOffers';
import React from 'react';
import { MenuItem } from '../types/menu';
import { DishCardPhoto } from './DishCardPhoto';
import { Box } from 'lucide-react';
import { DishFavoriteButton } from './DishFavoriteButton';

interface MenuItemGridCardProps {
  item: MenuItem;
  onClick: () => void;
  quantity?: number;
  onAddToCart?: (item: MenuItem) => void;
  onUpdateQuantity?: (id: string | number, newQuantity: number) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (item: MenuItem) => void;
}

export const MenuItemGridCard: React.FC<MenuItemGridCardProps> = ({
  item,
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
      className="fl-card relative bg-paper-card dark:bg-night-panel rounded-2xl border border-paper-border dark:border-night-border p-2.5 sm:p-3 flex flex-col justify-between transition-all active:scale-[0.99] cursor-pointer hover:border-brass/60 dark:hover:border-brass/60 shadow-xs text-start select-none group"
    >
      <button type="button" onClick={onClick} aria-label={tr('View details for {dish}', {dish: item.name})} className="absolute inset-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass cursor-pointer" />
      {onToggleFavorite && <div className="absolute end-2 top-2 z-10"><DishFavoriteButton name={item.name} pressed={isFavorite} onToggle={() => onToggleFavorite(item)} /></div>}
      <div className="pointer-events-none">
        {/* Top Dish Photo */}
        <div className="fl-card-photo fl-grid-photo relative aspect-square w-full rounded-xl overflow-hidden bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border mb-2.5">
          <DishCardPhoto posterPath={item.poster_path} />

          {/* 3D badge */}
          {has3D && (
            <div className="absolute top-1.5 start-1.5 bg-[#182019]/85 text-brass-light border border-brass/40 px-1.5 py-0.5 rounded-md backdrop-blur-xs flex items-center gap-1 text-[10px] font-bold">
              <Box className="w-2.5 h-2.5 text-brass" />
              <span>3D</span>
            </div>
          )}
        </div>

        {/* Dish Title & Description */}
        <h3 className="text-sm sm:text-base font-bold text-ink dark:text-cream font-heading leading-tight break-words [overflow-wrap:anywhere] group-hover:text-olive-deep dark:group-hover:text-brass-light transition-colors">
          <bdi {...menuTextAttributes(item.name, item.name_ur)}>{item.name}</bdi>
        </h3>

        {item.description && (
          <p className="text-xs text-ink-muted dark:text-cream-muted line-clamp-2 mt-1 leading-snug font-normal">
            <bdi {...menuTextAttributes(item.description, item.description_ur)}>{item.description}</bdi>
          </p>
        )}

        <DishQuickFacts item={item} />
      </div>

      {/* Bottom Price & Add Control */}
      <div className="pt-2 mt-2 border-t border-paper-border/60 dark:border-night-border/60 flex flex-wrap items-end gap-x-2 gap-y-1.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-1 text-xs font-extrabold text-[#735524] dark:text-brass sm:text-sm">
            <DisplayOfferPrice price={Number(item.price)} offer={item.offer} prominent />
          </div>
          {item.offer?.title && <div className="mt-1"><OfferBadge title={item.offer.title} /></div>}
        </div>

        {/* Local Order Preview Cart Control */}
        {onAddToCart && onUpdateQuantity && <div className="ms-auto"><MenuQuantityControls item={item} quantity={quantity} onAdd={onAddToCart} onUpdate={onUpdateQuantity} /></div>}
      </div>
    </article>
  );
};
