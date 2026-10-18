import React, { useRef, useEffect } from 'react';
import { Category } from '../types/menu';

interface CategoryBarProps {
  categories: Category[];
  activeCategoryId: string | number;
  onSelectCategory: (id: string | number) => void;
}

export const CategoryBar: React.FC<CategoryBarProps> = ({
  categories,
  activeCategoryId,
  onSelectCategory,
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
      aria-label="Menu categories"
      className="sticky top-[61px] z-20 bg-[#FFFFFF]/95 backdrop-blur-xs border-b border-[#E3E6E3] px-3 py-2 shadow-xs"
    >
      <div
        ref={containerRef}
        className="max-w-md mx-auto flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth"
      >
        {categories.map((cat) => {
          const isActive = cat.id === activeCategoryId;
          return (
            <button
              key={cat.id}
              data-category-id={cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className={`min-h-[44px] px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors duration-150 flex items-center justify-center shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#1C2526] text-[#FFFFFF]'
                  : 'bg-[#F6F7F5] text-[#1C2526] hover:bg-[#EBECE8]'
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
