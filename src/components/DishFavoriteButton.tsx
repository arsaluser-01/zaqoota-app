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
      className="group/heart pointer-events-auto relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81]"
    >
      <span className="fl-action-swatch grid size-8 place-items-center rounded-[10px] border border-[#E6E2D8] bg-[#F3EFEA] text-[#283618] shadow-sm group-hover/heart:border-[#C5A059] dark:border-[#2F3B32] dark:bg-[#242D26] dark:text-[#EADCB9]">
        <Heart aria-hidden="true" className={`size-3.5 ${pressed ? 'animate-pop fill-[#C5A059] text-[#88621E] dark:text-[#EADCB9]' : ''}`} />
      </span>
    </button>
  );
}
