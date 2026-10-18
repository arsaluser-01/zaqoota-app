import React, { useState } from 'react';
import { MenuItem } from '../types/menu';
import { getPosterUrl } from '../lib/supabase';
import { Box, ImageOff } from 'lucide-react';

interface MenuItemCardProps {
  item: MenuItem;
  currency: string;
  onClick: () => void;
}

export const MenuItemCard: React.FC<MenuItemCardProps> = ({
  item,
  currency,
  onClick,
}) => {
  const [imgError, setImgError] = useState(false);
  const posterUrl = getPosterUrl(item.poster_path);
  const has3D = Boolean(item.glb_path && item.glb_path.trim() !== '');

  const formattedPrice =
    typeof item.price === 'number'
      ? `${currency}${item.price.toFixed(2)}`
      : `${currency}${item.price}`;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className="bg-[#FFFFFF] rounded-2xl border border-[#E3E6E3] p-3.5 flex items-center justify-between gap-3.5 transition-all active:scale-[0.99] cursor-pointer hover:border-[#1C2526]/25 min-h-[96px] text-left select-none"
    >
      {/* Details */}
      <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h3 className="text-base font-bold text-[#1C2526] font-heading leading-tight truncate">
              {item.name}
            </h3>
            {/* Small 3D badge only when glb_path exists */}
            {has3D && (
              <span className="inline-flex items-center gap-1 bg-[#1C2526] text-[#FFFFFF] text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0">
                <Box className="w-2.5 h-2.5 text-[#C8372D]" />
                3D
              </span>
            )}
          </div>
          {item.description && (
            <p className="text-xs text-[#6B7678] line-clamp-2 leading-relaxed font-normal">
              {item.description}
            </p>
          )}
        </div>

        <div className="pt-2">
          <span className="text-sm font-extrabold text-[#1C2526] font-heading">
            {formattedPrice}
          </span>
        </div>
      </div>

      {/* Dish Photo / Clean Placeholder */}
      <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-[#F6F7F5] border border-[#E3E6E3] shrink-0">
        {posterUrl && !imgError ? (
          <img
            src={posterUrl}
            alt={item.name}
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#6B7678] p-2 text-center bg-[#F6F7F5]">
            <ImageOff className="w-6 h-6 stroke-[1.5] text-[#6B7678]/70" />
            <span className="text-[10px] text-[#6B7678] mt-1 font-medium">No photo</span>
          </div>
        )}

        {has3D && (
          <div className="absolute bottom-1 right-1 bg-[#1C2526]/80 text-[#FFFFFF] p-1 rounded-md backdrop-blur-xs">
            <Box className="w-3.5 h-3.5 text-[#FFFFFF]" />
          </div>
        )}
      </div>
    </div>
  );
};
