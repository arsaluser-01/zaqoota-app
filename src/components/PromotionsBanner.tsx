import React, { useState } from 'react';
import { Promotion } from '../types/menu';
import { getPromotionImageUrl } from '../lib/supabase';
import { Megaphone, X } from 'lucide-react';

interface PromotionsBannerProps {
  promotions?: Promotion[];
}

export const PromotionsBanner: React.FC<PromotionsBannerProps> = ({ promotions }) => {
  const [dismissed, setDismissed] = useState(false);
  const activePromotions = (promotions || []).filter((p) => p.is_active !== false);

  if (dismissed || activePromotions.length === 0) return null;

  return (
    <aside
      aria-label="Restaurant announcements"
      className="menu-container pt-3 md:pt-5 pb-1"
    >
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#283618] via-[#354720] to-[#283618] text-[#FAF8F5] border border-[#C5A059]/50 p-3.5 shadow-sm">
        {/* Close / Dismiss */}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="absolute top-2.5 right-2.5 p-1 text-[#EADCB9]/70 hover:text-[#FAF8F5] cursor-pointer rounded-lg hover:bg-[#FFFFFF]/10 transition-colors"
          aria-label="Dismiss restaurant announcements"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {activePromotions.slice(0, 2).map((promo) => {
            const imgUrl = getPromotionImageUrl(promo.image_path);
            return (
              <div key={promo.id} className="flex items-center gap-3">
                {imgUrl && (
                  <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-[#C5A059]/40 bg-[#182019]">
                    <img
                      src={imgUrl}
                      alt=""
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                )}

                <div className="flex-1 min-w-0 pr-6">
                  <div className="inline-flex items-center gap-1 text-[10px] font-bold text-[#EADCB9] uppercase tracking-wider bg-[#182019]/60 px-2 py-0.5 rounded-full border border-[#C5A059]/30 mb-1">
                    <Megaphone className="w-2.5 h-2.5 text-[#C5A059]" aria-hidden="true" />
                    <span>Restaurant announcement</span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#FAF8F5] font-heading leading-tight truncate">
                    {promo.title}
                  </h3>
                  {promo.subtitle && (
                    <p className="text-[11px] text-[#EADCB9]/90 line-clamp-1 mt-0.5">
                      {promo.subtitle}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
