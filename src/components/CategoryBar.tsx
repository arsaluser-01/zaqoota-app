import { getMenuCopy } from '../lib/menuCopy';
import { menuTextAttributes } from '../lib/menuLanguage';
import { menuOffersReadingId, menuScrollBehavior, type MenuReadingSection } from '../lib/useMenuCategoryNavigation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Category } from '../types/menu';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';

interface CategoryBarProps {
  categories: Category[];
  activeCategoryId: MenuReadingSection;
  onSelectAll?: () => void;
  onSelectCategory: (id: string | number) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  hasOffers?: boolean;
  offersSelected?: boolean;
  onSelectOffers?: () => void;
  favoriteCount?: number;
  favoritesSelected?: boolean;
  onSelectFavorites?: () => void;
  language?: 'original' | 'ur';
  layoutControls?: React.ReactNode;
  tableActionsRef?: React.Ref<HTMLDivElement>;
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81]';
const inactiveControl = 'border-[#E6E2D8] bg-[#F3EFEA] text-[#283618] hover:border-[#C5A059]/50 hover:bg-[#EAE5DC] dark:border-[#2F3B32] dark:bg-[#1B211C] dark:text-[#EADCB9] dark:hover:border-[#C5A059]/50';
const selectedControl = 'border-[#C5A059]/50 bg-[#283618] text-[#FAF8F5] dark:border-[#C5A059] dark:bg-[#C5A059] dark:text-[#131714]';

export const CategoryBar: React.FC<CategoryBarProps> = ({
  categories, activeCategoryId, onSelectAll, onSelectCategory, searchQuery = '', onSearchChange,
  hasOffers = false, offersSelected = false, onSelectOffers, favoriteCount = 0,
  favoritesSelected = false, onSelectFavorites, language = 'original', layoutControls, tableActionsRef,
}) => {
  const tr = getMenuCopy(language);
  const searchRef = useRef<HTMLInputElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ overflow: false, left: false, right: false });
  const [focusedArrow, setFocusedArrow] = useState<-1 | 0 | 1>(0);

  const updateEdges = useCallback(() => {
    const rail = railRef.current, viewport = viewportRef.current, track = trackRef.current;
    if (!rail || !viewport || !track) return;
    const inner = track.getBoundingClientRect(), outer = viewport.getBoundingClientRect();
    // Content geometry works in both LTR and RTL, independent of the scrollLeft convention.
    const overflow = inner.width > rail.clientWidth + 2;
    const left = overflow && inner.left < outer.left - 2;
    const right = overflow && inner.right > outer.right + 2;
    setEdges(previous => previous.overflow === overflow && previous.left === left && previous.right === right
      ? previous : { overflow, left, right });
  }, []);

  useEffect(() => {
    updateEdges();
    const rail = railRef.current, track = trackRef.current, viewport = viewportRef.current;
    if (!rail || !track || !viewport || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(rail);
    observer.observe(track);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [categories.length, updateEdges]);

  const showActive = !searchQuery && !offersSelected && !favoritesSelected;
  useEffect(() => {
    const viewport = viewportRef.current;
    const rail = railRef.current;
    if (!viewport || !rail) return;
    let frame = 0, passes = 0;
    const stop = () => { window.cancelAnimationFrame(frame); passes = 3; };
    const reveal = () => {
      const active = viewport.querySelector<HTMLElement>('[aria-current]');
      if (!active) return;
      const outer = viewport.getBoundingClientRect(), inner = active.getBoundingClientRect();
      const delta = inner.left < outer.left ? inner.left - outer.left - 4 :
        inner.right > outer.right ? inner.right - outer.right + 4 : 0;
      if (inner.width <= outer.width && Math.abs(delta) > 1) viewport.scrollBy({ left: delta, behavior: 'instant' });
      // The first move can reveal an arrow, reducing the viewport by one button.
      // Re-measure after it is painted, without taking over manual rail movement.
      if (++passes < 3) frame = window.requestAnimationFrame(reveal);
    };
    frame = window.requestAnimationFrame(reveal);
    rail.addEventListener('pointerdown', stop);
    rail.addEventListener('wheel', stop, { passive: true });
    rail.addEventListener('keydown', stop);
    return () => {
      stop();
      rail.removeEventListener('pointerdown', stop);
      rail.removeEventListener('wheel', stop);
      rail.removeEventListener('keydown', stop);
    };
  }, [activeCategoryId, edges.overflow, showActive, offersSelected, favoritesSelected, language]);

  const arrow = (direction: -1 | 1) => {
    const canMove = direction === -1 ? edges.left : edges.right;
    if (!canMove && focusedArrow !== direction) return null;
    const Icon = direction === -1 ? ChevronLeft : ChevronRight;
    return <button type="button"
      aria-label={direction === -1 ? tr("Scroll categories left") : tr("Scroll categories right")}
      aria-controls="menu-category-list" aria-disabled={!canMove} tabIndex={canMove ? undefined : -1}
      onFocus={() => setFocusedArrow(direction)} onBlur={() => setFocusedArrow(0)}
      onClick={() => {
        const viewport = viewportRef.current;
        if (canMove && viewport) viewport.scrollBy({ left: direction * Math.max(100, viewport.clientWidth * 0.75), behavior: menuScrollBehavior() });
      }}
      className={`fl-chip min-h-11 min-w-11 shrink-0 rounded-full border aria-disabled:opacity-40 ${inactiveControl} ${focusRing}`}>
      <Icon className="mx-auto size-4" aria-hidden="true" />
    </button>;
  };
  const chip = (selected: boolean) =>
    `fl-chip min-h-11 max-w-[70vw] shrink-0 rounded-full border px-3 text-sm font-semibold sm:max-w-[18rem] ${focusRing} ${selected ? selectedControl : inactiveControl}`;
  const allSelected = showActive && activeCategoryId === '';
  const readingOffers = showActive && activeCategoryId === menuOffersReadingId;

  return <div id="menu-navigation" className="contents sm:sticky sm:top-0 sm:z-20 sm:block sm:bg-[#FAF8F5] dark:sm:bg-[#131714]">
    {(onSearchChange || layoutControls || tableActionsRef) &&
      <div className="menu-container grid grid-cols-[minmax(0,1fr)_auto] gap-2 pb-1 pt-3 sm:items-center sm:gap-3 sm:pb-2 sm:pt-2">
        {onSearchChange && <div className="relative min-w-0 md:max-w-lg">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-[#283618]/60 dark:text-[#C5A059]/70" aria-hidden="true" />
          <input ref={searchRef} type="search" value={searchQuery} dir="auto" aria-label={tr("Search dishes")}
            onChange={event => onSearchChange(event.target.value)}
            placeholder={tr("Search dishes")}
            className={`fl-search min-h-11 w-full rounded-xl border border-[#E6E2D8] bg-white ps-10 ${searchQuery ? 'pe-12' : 'pe-2'} text-base text-[#1C2520] placeholder:text-[#636D64] outline-none focus:border-[#9C793B] focus:ring-1 focus:ring-[#9C793B] dark:border-[#2F3B32] dark:bg-[#1A201B] dark:text-[#F5F2EB] dark:placeholder:text-[#9BA69C] sm:text-sm [&::-webkit-search-cancel-button]:appearance-none`} />
          {searchQuery && <button type="button" aria-label={tr("Clear search")}
            onClick={() => { onSearchChange(''); searchRef.current?.focus({ preventScroll: true }); }}
            className={`absolute inset-y-0 end-0 flex min-w-11 items-center justify-center rounded-xl text-[#636D64] hover:text-[#1C2520] dark:text-[#9BA69C] dark:hover:text-[#F5F2EB] ${focusRing}`}><X className="size-4" aria-hidden="true" /></button>}
        </div>}
        {(tableActionsRef || layoutControls) && <div className="ms-auto flex min-w-0 items-center gap-1.5">
          {tableActionsRef && <div ref={tableActionsRef} className="fl-search-table-actions empty:hidden" />}
          {layoutControls && <div className="sm:hidden">{layoutControls}</div>}
        </div>}
      </div>}
    {(onSelectAll || onSelectFavorites || (hasOffers && onSelectOffers) || categories.length > 0) && <nav id="menu-category-nav" aria-label={tr("Menu categories")}
      className="sticky top-0 z-20 border-b border-[#E6E2D8] bg-[#FAF8F5] dark:border-[#2F3B32] dark:bg-[#131714] sm:static">
      <div className="menu-container py-1 sm:pb-2">
        <div dir="ltr" className="flex min-w-0 items-center gap-1" ref={railRef}>
          {arrow(-1)}
          <div id="menu-category-list" dir={language === 'ur' ? 'rtl' : 'ltr'} ref={viewportRef}
            onScroll={updateEdges}
            className="no-scrollbar min-w-0 flex-1 overflow-x-auto overscroll-x-contain py-[3px] motion-reduce:scroll-auto">
            <div className="flex w-max items-center gap-2 px-1" ref={trackRef}>
              {onSelectAll && <button type="button" aria-current={allSelected ? 'location' : undefined} onClick={onSelectAll}
                className={chip(allSelected)}>{tr("All")}</button>}
              {onSelectFavorites && <button type="button" aria-current={favoritesSelected ? 'page' : undefined} onClick={onSelectFavorites}
                className={chip(favoritesSelected)}>{tr("Favorites")}{favoriteCount ? ` (${favoriteCount})` : ''}</button>}
              {hasOffers && onSelectOffers && <button type="button" aria-current={offersSelected ? 'page' : readingOffers ? 'location' : undefined} onClick={onSelectOffers}
                className={chip(offersSelected || readingOffers)}>{tr("Offers")}</button>}
              {categories.map(category => {
                const active = String(category.id) === String(activeCategoryId) && showActive && !readingOffers;
                return <button key={category.id} type="button" data-category-id={category.id} aria-current={active ? 'location' : undefined}
                  onClick={() => {
                    if (searchQuery) onSearchChange?.('');
                    onSelectCategory(category.id);
                  }}
                  className={chip(active)}>
                  <bdi className="block truncate" {...menuTextAttributes(category.name, category.name_ur)}>{category.name}</bdi>
                </button>;
              })}
            </div>
          </div>
          {arrow(1)}
        </div>
      </div>
    </nav>}
  </div>;
};
