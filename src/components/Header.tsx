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
    <header className="relative w-full bg-[#FAF8F5] dark:bg-[#1A201B] border-b border-[#E6E2D8] dark:border-[#2F3B32] transition-colors">
      {/* A muted cover fades into the identity surface instead of ending abruptly. */}
      <div className="relative h-32 sm:h-40 lg:h-48 overflow-hidden bg-[#FAF8F5] dark:bg-[#1A201B]">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-45 saturate-75 dark:opacity-40"
          style={{ backgroundImage: `url("${heroBackground}")` }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#FAF8F5]/10 via-[#FAF8F5]/30 to-[#FAF8F5] dark:from-[#1A201B]/10 dark:via-[#1A201B]/30 dark:to-[#1A201B]"
          aria-hidden="true"
        />

        <div className="menu-container relative flex items-center justify-between gap-3 pt-4 sm:pt-5 lg:pt-6">
          <div className="inline-flex min-h-[36px] max-w-[55%] items-center gap-2 rounded-full bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#283618] shadow-sm backdrop-blur-md dark:bg-[#1A201B]/95 dark:text-[#EADCB9]">
            {tableId ? (
              <>
                <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Table {tableId}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{brandingMode === 'zaqoota_first' ? 'Zaqoota 3D Dining' : 'Explore our menu'}</span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E6E2D8] bg-[#FAF8F5] text-[#283618] shadow-sm transition-colors hover:bg-white hover:border-[#C5A059] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] cursor-pointer dark:border-[#C5A059]/40 dark:bg-[#1B211C] dark:text-[#EADCB9] dark:hover:bg-[#242D26]"
              aria-label="Share menu"
              title="Share menu"
            >
              {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            </button>
            <ThemeToggle className="h-11 w-11 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059]" />
          </div>
        </div>
      </div>

      <div className="menu-container relative flex items-center gap-4 pb-6 pt-0 sm:gap-5 sm:pb-7">
        <div className="relative shrink-0">
          {logoUrl && !logoError ? (
            <img
              src={logoUrl}
              alt={restaurant.name + ' logo'}
              className="h-16 w-16 sm:h-20 sm:w-20 rounded-[18px] bg-[#EEF3E9] object-cover dark:bg-[#242D26]"
              onError={() => setLogoError(true)}
            />
          ) : (
            <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-[18px] bg-[#EEF3E9] text-[#283618] dark:bg-[#242D26] dark:text-[#EADCB9]">
              <UtensilsCrossed className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-xl sm:text-2xl lg:text-3xl font-extrabold leading-tight tracking-tight text-[#283618] dark:text-[#F5F2EB] break-words">
            {restaurant.name}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#636D64] dark:text-[#9BA69C] break-words">
            {restaurant.slogan || 'Interactive 3D Table Menu'}
          </p>
        </div>
      </div>

      {copied && (
        <div
          role="status"
          className="absolute top-20 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-2rem)] bg-white text-[#283618] dark:bg-[#242D26] dark:text-[#F5F2EB] text-xs font-semibold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2"
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>Menu link copied to clipboard</span>
        </div>
      )}
    </header>
  );
};
