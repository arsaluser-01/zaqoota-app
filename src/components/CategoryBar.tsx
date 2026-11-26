import React, { useRef, useEffect } from 'react';
import { Category } from '../types/menu';
import { Search, X } from 'lucide-react';

interface CategoryBarProps {
  categories: Category[];
  activeCategoryId: string | number;
  onSelectCategory: (id: string | number) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export const CategoryBar: React.FC<CategoryBarProps> = ({
  categories,
  activeCategoryId,
  onSelectCategory,
  searchQuery = '',
  onSearchChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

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

  if (!categories || categories.length === 0) return null;

  return (
    <nav
      aria-label="Menu navigation and search"
      className="sticky top-0 z-20 bg-[#FAF8F5]/95 dark:bg-[#131714]/95 backdrop-blur-md border-b border-[#E6E2D8] dark:border-[#2F3B32] shadow-xs transition-colors"
    >
      <div className="menu-container pt-3 pb-2 space-y-2.5">
        {/* Sticky Customer Search Input */}
        {onSearchChange && (
          <div className="relative flex items-center md:max-w-lg">
            <Search className="w-4 h-4 absolute left-3.5 text-[#283618]/60 dark:text-[#C5A059]/70 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search dish names or descriptions…"
              aria-label="Search dishes"
              className="w-full min-h-[42px] pl-10 pr-9 text-xs sm:text-sm rounded-xl bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] text-[#1C2520] dark:text-[#F5F2EB] placeholder:text-[#636D64] dark:placeholder:text-[#9BA69C]/60 focus:outline-none focus:border-[#C5A059] dark:focus:border-[#C5A059] shadow-2xs transition-colors"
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
        <div
          ref={containerRef}
          className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth py-0.5"
        >
          {categories.map((cat) => {
            const isActive = cat.id === activeCategoryId && !searchQuery;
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
                className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-150 flex items-center justify-center shrink-0 cursor-pointer select-none active:scale-95 border ${
                  isActive
                    ? 'bg-[#283618] text-[#FAF8F5] border-[#C5A059]/50 shadow-xs dark:bg-[#C5A059] dark:text-[#131714] dark:border-[#C5A059]'
                    : 'bg-[#F3EFEA] text-[#283618] border-[#E6E2D8] hover:border-[#C5A059]/50 hover:bg-[#EAE5DC] dark:bg-[#1B211C] dark:text-[#EADCB9] dark:border-[#2F3B32] dark:hover:border-[#C5A059]/50'
                }`}
              >
                <bdi>{cat.name}</bdi>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
