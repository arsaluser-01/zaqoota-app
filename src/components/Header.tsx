import { getMenuCopy } from '../lib/menuCopy';
import React, { useEffect, useRef, useState } from 'react';
import { Restaurant } from '../types/menu';
import { getLogoUrl, getCoverUrl } from '../lib/supabase';
import { ThemeToggle } from './ThemeToggle';
import { UtensilsCrossed, Share2, Check, Sparkles, UserRound } from 'lucide-react';

interface HeaderProps {
  restaurant: Restaurant;
  tableId: string | null;
  hasUrdu?: boolean;
  language?: 'original' | 'ur';
  onToggleLanguage?: () => void;
  onOpenCustomerAccount?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ restaurant, tableId, hasUrdu = false, language = 'original', onToggleLanguage, onOpenCustomerAccount }) => {
  const tr = getMenuCopy(language);
  const [logoError, setLogoError] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<{ url: string; copied: boolean } | null>(null);
  const shareAttempt = useRef(0);
  const displayedUrl = typeof window !== 'undefined' ? window.location.href : '';
  const shareResult = shareFeedback?.url === displayedUrl ? shareFeedback : null;

  useEffect(() => {
    if (!shareResult?.copied) return;
    const timer = window.setTimeout(() => setShareFeedback(previous => previous === shareResult ? null : previous), 2800);
    return () => window.clearTimeout(timer);
  }, [shareResult]);
  const logoUrl = getLogoUrl(restaurant.logo_path);
  const coverUrl = getCoverUrl(restaurant.cover_path);
  const brandingMode = restaurant.branding_mode || 'restaurant_first';

  const handleShare = async () => {
    const attempt = ++shareAttempt.current;
    const url = window.location.href;
    setShareFeedback(null);
    const shareData = {
      title: `$<bdi>{restaurant.name}</bdi> | Menu`,
      text: `Explore the digital menu and 3D dishes at ${restaurant.name}`,
      url,
    };

    try {
      if (typeof navigator.share === 'function' &&
          (typeof navigator.canShare !== 'function' || navigator.canShare(shareData))) {
        await navigator.share(shareData);
        return;
      }
    } catch (err) {
      if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') return;
    }

    const current = () => shareAttempt.current === attempt && window.location.href === url;
    if (!current()) return;

    try {
      await navigator.clipboard.writeText(url);
      if (current()) setShareFeedback({ url, copied: true });
      return;
    } catch {
      if (!current()) return;
    }

    // Some browsers block the clipboard or return false rather than throwing.
    const input = document.createElement('input');
    const previousFocus = document.activeElement;
    input.value = url;
    input.readOnly = true;
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    let copied = false;
    try {
      input.select();
      copied = document.execCommand?.('copy') === true;
    } catch { /* Offer the selectable link instead. */ }
    finally {
      input.remove();
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    }
    if (current()) setShareFeedback({ url, copied });
  };

  const heroBackground =
    coverUrl ||
    'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=80';

  return (
    <header className="relative w-full bg-[#FAF8F5] dark:bg-[#1A201B] border-b border-[#E6E2D8] dark:border-[#2F3B32] transition-colors">
      {/* A muted cover fades into the identity surface instead of ending abruptly. */}
      <div className="relative h-14 sm:h-24 lg:h-28 overflow-hidden bg-[#FAF8F5] dark:bg-[#1A201B]">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-45 saturate-75 dark:opacity-40"
          style={{ backgroundImage: `url("${heroBackground}")` }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#FAF8F5]/10 via-[#FAF8F5]/30 to-[#FAF8F5] dark:from-[#1A201B]/10 dark:via-[#1A201B]/30 dark:to-[#1A201B]"
          aria-hidden="true"
        />

        <div className="menu-container relative flex items-center justify-end gap-2 pt-2 sm:justify-between sm:pt-4">
          <div className="hidden min-h-[36px] max-w-[42%] items-center gap-2 rounded-full bg-white/95 px-3 py-2 text-xs font-semibold text-[#283618] shadow-sm backdrop-blur-md dark:bg-[#1A201B]/95 dark:text-[#EADCB9] sm:inline-flex sm:max-w-[55%]">
            {tableId ? (
              <>
                <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{tr('Table {table}', {table: tableId})}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{brandingMode === 'zaqoota_first' ? tr("Zaqoota 3D Dining") : tr("Explore our menu")}</span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {hasUrdu && onToggleLanguage && (
              <button
                type="button"
                onClick={onToggleLanguage}
                className="flex h-11 min-w-11 items-center justify-center rounded-full border border-[#E6E2D8] bg-[#FAF8F5] px-2.5 text-xs font-bold text-[#283618] shadow-sm transition-colors hover:bg-white hover:border-[#C5A059] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81] dark:border-[#C5A059]/40 dark:bg-[#1B211C] dark:text-[#EADCB9] dark:hover:bg-[#242D26]"
                aria-label={language === 'ur' ? 'مینو انگریزی میں دیکھیں' : 'Switch menu language to Urdu'}
                title={language === 'ur' ? 'English' : 'اردو'}
              >
                <span lang={language === 'ur' ? 'en' : 'ur'}>{language === 'ur' ? 'English' : 'اردو'}</span>
              </button>
            )}
            {onOpenCustomerAccount && <button type="button" onClick={onOpenCustomerAccount}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E6E2D8] bg-[#FAF8F5] text-[#283618] shadow-sm transition-colors hover:bg-white hover:border-[#C5A059] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81] dark:border-[#C5A059]/40 dark:bg-[#1B211C] dark:text-[#EADCB9] dark:hover:bg-[#242D26]"
              aria-label={tr("Customer account")} title={tr("Customer account")}><UserRound className="h-4 w-4" aria-hidden="true" /></button>}
            <button
              type="button"
              onClick={handleShare}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E6E2D8] bg-[#FAF8F5] text-[#283618] shadow-sm transition-colors hover:bg-white hover:border-[#C5A059] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81] cursor-pointer dark:border-[#C5A059]/40 dark:bg-[#1B211C] dark:text-[#EADCB9] dark:hover:bg-[#242D26]"
              aria-label={tr("Share menu")}
              title={tr("Share menu")}
            >
              {shareResult?.copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            </button>
            <ThemeToggle className="h-11 w-11 shadow-sm" />
          </div>
        </div>
      </div>

      <div className="menu-container relative flex items-center gap-3 pb-2.5 pt-0 sm:gap-4 sm:pb-4">
        <div className="relative shrink-0">
          {logoUrl && !logoError ? (
            <img
              src={logoUrl}
              alt={restaurant.name + ' logo'}
              className="h-11 w-11 sm:h-14 sm:w-14 rounded-2xl bg-[#EEF3E9] object-cover dark:bg-[#242D26]"
              onError={() => setLogoError(true)}
            />
          ) : (
            <div className="flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-[#EEF3E9] text-[#283618] dark:bg-[#242D26] dark:text-[#EADCB9]">
              <UtensilsCrossed className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-lg sm:text-xl lg:text-2xl font-extrabold leading-tight tracking-tight text-[#283618] dark:text-[#F5F2EB] break-words">
            {restaurant.name}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm leading-relaxed text-[#636D64] dark:text-[#9BA69C] break-words line-clamp-1">
            {tableId && <span className="me-2 inline-block font-semibold sm:hidden">{tr('Table {table}', {table: tableId})}</span>}{' '}
            <span className={restaurant.slogan ? '' : tableId ? 'hidden sm:inline' : ''}>
              {restaurant.slogan || (tableId ? tr("Interactive 3D Table Menu") : tr("Explore our menu"))}
            </span>
          </p>
        </div>
      </div>

      {shareResult && (
        <div
          role="status"
          className="absolute top-14 sm:top-20 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-2rem)] bg-white text-[#283618] dark:bg-[#242D26] dark:text-[#F5F2EB] text-xs font-semibold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2"
        >
          {shareResult.copied ? <>
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{tr("Menu link copied to clipboard")}</span>
          </> : <label className="min-w-0 space-y-1">
            <span>{tr("Copy this menu link manually")}</span>
            <input type="text" readOnly value={shareResult.url} onFocus={event => event.currentTarget.select()}
              className="min-h-11 w-full rounded border border-current/30 bg-transparent px-2 font-normal" />
          </label>}
        </div>
      )}
    </header>
  );
};
