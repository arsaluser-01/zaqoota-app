import { useMenuCopy } from '../lib/menuCopy';
import React, { useState, useEffect, useRef } from 'react';
import { Promotion } from '../types/menu';
import { getPromotionImageUrl, logEngagement } from '../lib/supabase';
import { Megaphone, X } from 'lucide-react';

import { observeVisibleOnce } from '../lib/visibleExposure';

interface PromotionsBannerProps {
  code?: string;
  promotions?: Promotion[];
}

/** The guest menu shows only the first promotions in the owner's order. */
export const visiblePromotionLimit = 2;

export const PromotionsBanner: React.FC<PromotionsBannerProps> = ({ promotions, code }) => {
  const tr = useMenuCopy();
  const [dismissed, setDismissed] = useState(false);
  const activePromotions = (promotions || []).filter((p) => p.is_active !== false);

  const bannerRef=useRef<HTMLDivElement>(null), seen=useRef(new Set<string>());
  const shown=activePromotions.slice(0,visiblePromotionLimit).map(p=>String(p.id)).join(',');
  useEffect(()=>{
    if(!code||dismissed||!bannerRef.current)return;
    const cleanups=[...bannerRef.current.querySelectorAll<HTMLElement>('[data-promotion-id]')].flatMap(el=>{
      const id=el.dataset.promotionId;if(!id||seen.current.has(id))return [];
      return [observeVisibleOnce(el,()=>{if(seen.current.has(id))return;seen.current.add(id);void logEngagement(code,'promotion_impression',id)})];
    });
    return ()=>cleanups.forEach(f=>f());
  },[code,dismissed,shown]);
  if (dismissed || activePromotions.length === 0) return null;

  return (
    <aside
      aria-label={tr("Restaurant announcements")}
      className="pt-1 md:pt-3"
    >
      <div className="fl-announcement relative overflow-hidden rounded-xl border border-[#DBE2D4] bg-olive-tint p-2.5 pr-12 text-olive-deep dark:border-[#384838] dark:bg-[#202C21] dark:text-cream sm:rounded-2xl sm:p-3.5 sm:pr-14">
        {/* Close / Dismiss */}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="absolute right-0.5 top-0.5 grid size-11 cursor-pointer place-items-center rounded-lg text-[#435345] hover:bg-white/50 focus-visible:outline-2 focus-visible:outline-[#735524] dark:text-[#D8E0D4] dark:hover:bg-white/10 dark:focus-visible:outline-[#EBCB81]"
          aria-label={tr("Dismiss restaurant announcements")}
        >
          <X className="w-3.5 h-3.5" />
        </button>

        <div ref={bannerRef} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {activePromotions.slice(0, visiblePromotionLimit).map((promo) => {
            const imgUrl = getPromotionImageUrl(promo.image_path);
            return (
              <div key={promo.id} data-promotion-id={String(promo.id)} className="flex items-center gap-3">
                {imgUrl && (
                  <div className="size-12 sm:size-14 rounded-lg overflow-hidden shrink-0 border border-brass/40 bg-[#182019]">
                    <img
                      src={imgUrl}
                      alt=""
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[#435345] dark:text-[#C5D1C0]">
                    <Megaphone className="size-3 shrink-0" aria-hidden="true" />
                    <span>{tr("Restaurant announcement")}</span>
                  </div>
                  <h3 className="line-clamp-2 text-sm font-bold leading-tight">
                    {promo.title}
                  </h3>
                  {promo.subtitle && (
                    <p className="mt-0.5 line-clamp-2 text-xs text-[#526455] dark:text-[#BECABD]">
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
