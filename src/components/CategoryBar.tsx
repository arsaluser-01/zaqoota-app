import { menuTextAttributes } from '../lib/menuLanguage';
import React, { useRef, useEffect } from 'react';
import { Category } from '../types/menu';
import { ChevronLeft, ChevronRight, Heart, Search, Sparkles, X } from 'lucide-react';

interface CategoryBarProps {
  categories: Category[];
  activeCategoryId: string | number;
  onSelectCategory: (id: string | number) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  hasOffers?: boolean;
  offersSelected?: boolean;
  onSelectOffers?: () => void;
  favoriteCount?: number;
  favoritesSelected?: boolean;
  onSelectFavorites?: () => void;
}

export const CategoryBar: React.FC<CategoryBarProps> = ({
  categories,
  activeCategoryId,
  onSelectCategory,
  searchQuery = '',
  onSearchChange,
  hasOffers = false,
  offersSelected = false,
  onSelectOffers,
  favoriteCount = 0,
  favoritesSelected = false,
  onSelectFavorites,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);

  const updateScrollEdges = React.useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    setCanScrollLeft(container.scrollLeft > 2);
    setCanScrollRight(container.scrollLeft + container.clientWidth < container.scrollWidth - 2);
  }, []);

  // Scroll active tab into view horizontally
  useEffect(() => {
    if (!containerRef.current) return;
    const activeEl = containerRef.current.querySelector(
      `[data-category-id="${activeCategoryId}"]`
    ) as HTMLElement;
    if (activeEl) {
      const container = containerRef.current;
      const scrollLeft =
        activeEl.offsetLeft - container.offsetWidth / 2 + activeEl.offsetWidth / 2;
      container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
    }
  }, [activeCategoryId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    updateScrollEdges();
    const observer = new ResizeObserver(updateScrollEdges);
    observer.observe(container);
    return () => observer.disconnect();
  }, [categories, updateScrollEdges]);

  if ((!categories || categories.length === 0) && !hasOffers) return null;

  function scroll(direction: -1 | 1) {
    containerRef.current?.scrollBy({ left: direction * Math.max(180, containerRef.current.clientWidth * 0.7), behavior: 'smooth' });
  }

  return (
    <nav
      aria-label="Menu navigation and search"
      className="sticky top-0 z-20 bg-[#FAF8F5]/95 dark:bg-[#131714]/95 backdrop-blur-md border-b border-[#E6E2D8] dark:border-[#2F3B32] shadow-xs transition-colors"
    >
      <div className="menu-container py-2 space-y-2">
        {/* Sticky Customer Search Input */}
        {onSearchChange && (
          <div className="relative flex items-center md:max-w-lg">
            <Search className="w-4 h-4 absolute left-3.5 text-[#283618]/60 dark:text-[#C5A059]/70 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search dish names or descriptions…"
              dir="auto"
              aria-label="Search dishes"
              className="w-full min-h-10 pl-10 pr-9 text-xs sm:text-sm rounded-xl bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] text-[#1C2520] dark:text-[#F5F2EB] placeholder:text-[#636D64] dark:placeholder:text-[#9BA69C]/60 focus:outline-none focus:border-[#C5A059] dark:focus:border-[#C5A059] shadow-2xs transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 p-1 text-[#636D64] hover:text-[#1C2520] dark:text-[#9BA69C] dark:hover:text-[#F5F2EB] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Sticky Horizontal Category Chips (No Dropdown in Customer View) */}
        <div className="flex items-center gap-1">
          {canScrollLeft ? (
            <button type="button" aria-label="Scroll categories left" aria-controls="menu-category-list" onClick={() => scroll(-1)} className="min-h-11 min-w-11 shrink-0 rounded-lg border border-[#E6E2D8] bg-white text-[#283618] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] dark:border-[#2F3B32] dark:bg-[#1A201B] dark:text-[#EADCB9]">
              <ChevronLeft className="mx-auto h-4 w-4" aria-hidden="true" />
            </button>
          ) : <span className="w-2 shrink-0" aria-hidden="true" />}
          <div
          id="menu-category-list"
          ref={containerRef}
          onScroll={updateScrollEdges}
          className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth py-0.5"
        >
          {onSelectFavorites && (
            <button type="button" aria-current={favoritesSelected ? 'page' : undefined} onClick={onSelectFavorites}
              className={`min-h-9 shrink-0 rounded-xl border px-3 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${favoritesSelected
                ? 'bg-[#C5A059] text-[#131714] border-[#C5A059]'
                : 'bg-[#EEF3E9] text-[#283618] border-[#E6E2D8] dark:bg-[#242D26] dark:text-[#EADCB9] dark:border-[#2F3B32]'}`}>
              <Heart className="h-3.5 w-3.5" aria-hidden="true" /> Favorites{favoriteCount ? ` (${favoriteCount})` : ''}
            </button>
          )}
          {hasOffers && onSelectOffers && (
            <button type="button" aria-current={offersSelected ? 'page' : undefined} onClick={onSelectOffers}
              className={`min-h-9 shrink-0 rounded-xl border px-3 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${offersSelected
                ? 'bg-[#C5A059] text-[#131714] border-[#C5A059]'
                : 'bg-[#EEF3E9] text-[#283618] border-[#C5A059]/50 dark:bg-[#242D26] dark:text-[#EADCB9] dark:border-[#C5A059]/50'}`}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Offers
            </button>
          )}
          {categories.map((cat) => {
            const isActive = cat.id === activeCategoryId && !searchQuery && !offersSelected && !favoritesSelected;
            return (
              <button
                key={cat.id}
                type="button"
                data-category-id={cat.id}
                onClick={() => {
                  if (searchQuery && onSearchChange) {
                    onSearchChange('');
                  }
                  onSelectCategory(cat.id);
                }}
                className={`min-h-9 px-3.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-150 flex items-center justify-center shrink-0 cursor-pointer select-none active:scale-95 border ${
                  isActive
                    ? 'bg-[#283618] text-[#FAF8F5] border-[#C5A059]/50 shadow-xs dark:bg-[#C5A059] dark:text-[#131714] dark:border-[#C5A059]'
                    : 'bg-[#F3EFEA] text-[#283618] border-[#E6E2D8] hover:border-[#C5A059]/50 hover:bg-[#EAE5DC] dark:bg-[#1B211C] dark:text-[#EADCB9] dark:border-[#2F3B32] dark:hover:border-[#C5A059]/50'
                }`}
              >
                <bdi {...menuTextAttributes(cat.name, cat.name_ur)}>{cat.name}</bdi>
              </button>
            );
          })}
        </div>
          {canScrollRight ? (
            <button type="button" aria-label="Scroll categories right" aria-controls="menu-category-list" onClick={() => scroll(1)} className="min-h-11 min-w-11 shrink-0 rounded-lg border border-[#E6E2D8] bg-white text-[#283618] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] dark:border-[#2F3B32] dark:bg-[#1A201B] dark:text-[#EADCB9]">
              <ChevronRight className="mx-auto h-4 w-4" aria-hidden="true" />
            </button>
          ) : <span className="w-2 shrink-0" aria-hidden="true" />}
        </div>
      </div>
    </nav>
  );
};
