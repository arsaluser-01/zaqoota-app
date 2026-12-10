import { useMenuCopy } from '../lib/menuCopy';
import React from 'react';
import { Heart } from 'lucide-react';

export function DishFavoriteButton({ name, pressed, onToggle }: { name: string; pressed: boolean; onToggle: () => void }) {
  const tr = useMenuCopy();
  return (
    <button
      type="button"
      aria-label={tr(pressed ? 'Remove {dish} from favorites' : 'Save {dish} to favorites', {dish: name})}
      aria-pressed={pressed}
      onClick={onToggle}
      className="pointer-events-auto relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#E6E2D8] bg-white/95 text-[#7A5645] shadow-sm hover:border-[#C5A059] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:border-[#2F3B32] dark:bg-[#1A201B]/95 dark:text-[#EADCB9] dark:focus-visible:outline-[#EBCB81]"
    >
      <Heart aria-hidden="true" className={`h-5 w-5 ${pressed ? 'fill-[#C5A059] text-[#88621E] dark:text-[#EADCB9]' : ''}`} />
    </button>
  );
}
