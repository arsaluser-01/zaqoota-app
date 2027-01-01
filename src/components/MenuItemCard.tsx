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

interface MenuItemCardProps {
  item: MenuItem;
  onClick: () => void;
  quantity?: number;
  onAddToCart?: (item: MenuItem) => void;
  onUpdateQuantity?: (id: string | number, newQuantity: number) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (item: MenuItem) => void;
}

export const MenuItemCard: React.FC<MenuItemCardProps> = ({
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
      className="fl-card relative bg-paper-card dark:bg-night-panel rounded-2xl border border-paper-border dark:border-night-border p-2.5 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5 sm:gap-3 sm:p-3 transition-all active:scale-[0.99] cursor-pointer hover:border-brass/60 dark:hover:border-brass/60 shadow-xs text-start select-none group"
    >
      <button type="button" onClick={onClick} aria-label={tr('View details for {dish}', {dish: item.name})} className="absolute inset-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass cursor-pointer" />
      {/* Dish Photo / Clean Placeholder */}
      <div className="fl-card-photo pointer-events-none relative size-[88px] sm:size-[104px] rounded-xl overflow-hidden bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border shrink-0">
        <DishCardPhoto posterPath={item.poster_path} />

        {has3D && (
          <div title={tr("Interactive 3D model available")} className="absolute bottom-1 end-1 bg-[#182019]/85 text-brass-light border border-brass/40 p-1 rounded-md backdrop-blur-xs">
            <Box aria-hidden="true" className="w-3.5 h-3.5 text-brass" />
            <span className="sr-only">{tr("Interactive 3D model available")}</span>
          </div>
        )}
      </div>
      {/* Details */}
      <div className="pointer-events-none min-w-0">
        <div>
          <div className="flex min-w-0 items-start gap-2 mb-0.5" data-dish-title-row>
            <h3 className="min-w-0 flex-1 text-[17px] font-bold text-ink dark:text-cream font-heading leading-tight break-words [overflow-wrap:anywhere] group-hover:text-olive-deep dark:group-hover:text-brass-light transition-colors">
              <bdi {...menuTextAttributes(item.name, item.name_ur)}>{item.name}</bdi>
            </h3>
          </div>
          {item.description && (
            <p className="text-sm text-[#4C5A50] dark:text-[#CAD6CA] line-clamp-2 leading-snug font-normal">
              <bdi {...menuTextAttributes(item.description, item.description_ur)}>{item.description}</bdi>
            </p>
          )}

          <DishQuickFacts item={item} />
        </div>

        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
          <div className="min-w-0">
            <div className="min-w-0">
              <DisplayOfferPrice price={Number(item.price)} offer={item.offer} prominent />
            </div>
            {item.offer?.title && <div className="mt-1"><OfferBadge title={item.offer.title} /></div>}
          </div>

          {(onToggleFavorite || (onAddToCart && onUpdateQuantity)) && <div data-dish-actions className="ms-auto flex items-center gap-0.5">
            {onToggleFavorite && <DishFavoriteButton name={item.name} pressed={isFavorite} onToggle={() => onToggleFavorite(item)} />}
            {onAddToCart && onUpdateQuantity && <MenuQuantityControls item={item} quantity={quantity} onAdd={onAddToCart} onUpdate={onUpdateQuantity} />}
          </div>}
        </div>
      </div>
    </article>
  );
};
