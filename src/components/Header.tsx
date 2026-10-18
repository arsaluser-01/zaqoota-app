import React, { useState } from 'react';
import { Restaurant } from '../types/menu';
import { getLogoUrl } from '../lib/supabase';
import { UtensilsCrossed } from 'lucide-react';

interface HeaderProps {
  restaurant: Restaurant;
  tableId: string | null;
}

export const Header: React.FC<HeaderProps> = ({ restaurant, tableId }) => {
  const [logoError, setLogoError] = useState(false);
  const logoUrl = getLogoUrl(restaurant.logo_path);

  return (
    <header className="bg-[#FFFFFF] border-b border-[#E3E6E3] sticky top-0 z-30 px-4 py-3 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <div className="max-w-md mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {logoUrl && !logoError ? (
            <img
              src={logoUrl}
              alt={restaurant.name}
              className="w-10 h-10 rounded-full object-cover border border-[#E3E6E3] shrink-0"
              onError={() => setLogoError(true)}
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#F6F7F5] border border-[#E3E6E3] flex items-center justify-center text-[#1C2526] shrink-0">
              <UtensilsCrossed className="w-5 h-5 text-[#6B7678]" />
            </div>
          )}

          <div className="min-w-0">
            <h1 className="text-lg font-bold text-[#1C2526] truncate tracking-tight font-heading leading-tight">
              {restaurant.name}
            </h1>
            <p className="text-xs text-[#6B7678] font-medium">Digital Table Menu</p>
          </div>
        </div>

        {tableId && (
          <div className="shrink-0 bg-[#F6F7F5] border border-[#E3E6E3] px-3 py-1 rounded-full flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#C8372D] inline-block" />
            <span className="text-xs font-semibold text-[#1C2526] whitespace-nowrap">
              Table {tableId}
            </span>
          </div>
        )}
      </div>
    </header>
  );
};
