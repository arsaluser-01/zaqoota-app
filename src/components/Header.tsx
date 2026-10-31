import React, { useState } from 'react';
import { Restaurant } from '../types/menu';
import { getLogoUrl, getCoverUrl } from '../lib/supabase';
import { ThemeToggle } from './ThemeToggle';
import { UtensilsCrossed, Share2, Check, Sparkles } from 'lucide-react';

interface HeaderProps {
  restaurant: Restaurant;
  tableId: string | null;
}

export const Header: React.FC<HeaderProps> = ({ restaurant, tableId }) => {
  const [logoError, setLogoError] = useState(false);
  const [copied, setCopied] = useState(false);
  const logoUrl = getLogoUrl(restaurant.logo_path);
  const coverUrl = getCoverUrl(restaurant.cover_path);
  const brandingMode = restaurant.branding_mode || 'restaurant_first';

  const handleShare = async () => {
    const shareData = {
      title: `${restaurant.name} | Menu`,
      text: `Explore the digital menu and 3D dishes at ${restaurant.name}`,
      url: window.location.href,
    };

    if (navigator.share && typeof navigator.canShare === 'function' && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        // If user cancelled, don't fallback to copy
        if (err?.name === 'AbortError') return;
      }
    }

    // Fallback: Copy link to clipboard
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2800);
    } catch {
      // Graceful fallback for non-secure / blocked clipboard
      const input = document.createElement('input');
      input.value = window.location.href;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2800);
    }
  };

  const heroBackground =
    coverUrl ||
    'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=80';

  return (
    <header className="relative w-full overflow-hidden bg-[#182019] text-[#FAF8F5]">
      {/* Heritage Cover Background with Readability Gradient */}
      <div className="relative min-h-[160px] sm:min-h-[190px] w-full flex flex-col justify-between p-4 sm:p-5">
        {/* Cover photo / Atmospheric culinary pattern */}
        <div
          className={`absolute inset-0 bg-cover bg-center ${
            coverUrl ? 'opacity-45' : 'opacity-30 mix-blend-overlay'
          } transition-opacity duration-500`}
          style={{
            backgroundImage: `url("${heroBackground}")`,
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#182019]/80 via-[#182019]/85 to-[#131714]"
          aria-hidden="true"
        />

        {/* Top Bar: Discreet Table context / Mode Badge + Share + Theme Toggle */}
        <div className="relative z-10 max-w-md mx-auto w-full flex items-center justify-between gap-2">
          {/* Table indicator or branding mode badge */}
          <div className="flex items-center gap-2">
            {tableId ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#283618]/90 border border-[#C5A059]/40 text-[#EADCB9] text-xs font-semibold backdrop-blur-xs shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059] animate-pulse" />
                <span>Table {tableId}</span>
              </div>
            ) : brandingMode === 'zaqoota_first' ? (
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#283618]/80 border border-[#C5A059]/40 text-[#EADCB9] text-[10px] font-bold tracking-wider uppercase backdrop-blur-xs">
                <Sparkles className="w-2.5 h-2.5 text-[#C5A059]" />
                <span>Zaqoota 3D Dining</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#283618]/70 border border-[#C5A059]/30 text-[#EADCB9] text-[11px] font-medium tracking-wide">
                <Sparkles className="w-3 h-3 text-[#C5A059]" />
                <span>Heritage Dining</span>
              </div>
            )}
          </div>

          {/* Action controls: Share & Theme toggle */}
          <div className="flex items-center gap-2">
            {/* Share button */}
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-full bg-[#283618]/80 hover:bg-[#283618] active:scale-95 text-[#EADCB9] border border-[#C5A059]/40 hover:border-[#C5A059] text-xs font-semibold flex items-center gap-1.5 backdrop-blur-xs transition-all cursor-pointer shadow-xs"
              aria-label="Share menu"
              title="Share menu"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-[11px] text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[#C5A059]" />
                  <span className="text-[11px] hidden xs:inline">Share</span>
                </>
              )}
            </button>

            {/* Theme Toggle on top-right */}
            <ThemeToggle className="bg-[#283618]/80 border-[#C5A059]/40 hover:border-[#C5A059] text-[#EADCB9]" />
          </div>
        </div>

        {/* Lower Portion: Overlay Restaurant Identity (Logo, Name, Slogan) */}
        <div className="relative z-10 max-w-md mx-auto w-full pt-4 pb-1">
          <div className="flex items-center gap-3.5">
            {logoUrl && !logoError ? (
              <img
                src={logoUrl}
                alt={restaurant.name}
                className="w-13 h-13 rounded-2xl object-cover border-2 border-[#C5A059]/60 shadow-md shrink-0 bg-[#283618]"
                onError={() => setLogoError(true)}
              />
            ) : (
              <div className="w-13 h-13 rounded-2xl bg-[#283618] border-2 border-[#C5A059]/50 flex items-center justify-center text-[#EADCB9] shadow-md shrink-0">
                <UtensilsCrossed className="w-6 h-6 text-[#C5A059]" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#FAF8F5] truncate tracking-tight font-heading leading-tight drop-shadow-xs capitalize">
                {restaurant.name}
              </h1>
              {restaurant.slogan ? (
                <p className="text-xs text-[#EADCB9] font-medium tracking-wide mt-0.5 line-clamp-1">
                  {restaurant.slogan}
                </p>
              ) : (
                <p className="text-xs text-[#EADCB9]/90 font-medium tracking-wide flex items-center gap-1.5 mt-0.5">
                  <span>Interactive 3D Table Menu</span>
                  <span className="text-[#C5A059]">·</span>
                  <span className="text-[#C5A059]">Curated Selection</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Copied Toast Banner */}
      {copied && (
        <div
          role="status"
          className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-[#283618] text-[#FAF8F5] border border-[#C5A059] text-xs font-semibold px-4 py-2 rounded-full shadow-lg flex items-center gap-2 animate-fade-in"
        >
          <Check className="w-4 h-4 text-emerald-400" />
          <span>Menu link copied to clipboard</span>
        </div>
      )}
    </header>
  );
};
