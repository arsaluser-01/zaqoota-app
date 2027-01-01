import { greeting } from '../lib/greeting';
import { getMenuCopy } from '../lib/menuCopy';
import React, { useEffect, useRef, useState } from 'react';
import { Restaurant } from '../types/menu';
import { getLogoUrl, getCoverUrl } from '../lib/supabase';
import { ThemeToggle } from './ThemeToggle';
import { guestPalettes, parseGuestPalette, type GuestPalette } from '../lib/guestPalette';
import { UtensilsCrossed, Share2, Check, UserRound, Palette } from 'lucide-react';
import { DaavaroLogo, DaavaroMark } from './DaavaroLogo';

interface HeaderProps {
  restaurant: Restaurant;
  tableId: string | null;
  hasUrdu?: boolean;
  language?: 'original' | 'ur';
  onToggleLanguage?: () => void;
  onOpenCustomerAccount?: () => void;
  guestPalette?: GuestPalette;
  onGuestPaletteChange?: (palette: GuestPalette) => void;
}

export const Header: React.FC<HeaderProps> = ({ restaurant, tableId, hasUrdu = false, language = 'original', onToggleLanguage, onOpenCustomerAccount, guestPalette = 'olive', onGuestPaletteChange }) => {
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
      title: `${restaurant.name} | Menu`,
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

  const tool = "fl-header-control inline-flex h-11 min-w-11 items-center justify-center rounded-xl border px-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2";
  const guest = language === 'ur';
  const paletteLabel = guest ? 'مینو کے رنگ' : 'Menu colors';
  const contentLanguage = language === 'ur' ? 'ur' : 'en';
  return (
    <header className="menu-container relative pt-2 sm:pt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 sm:mb-3" data-guest-toolbar>
        <div className="flex min-w-0 items-center gap-2 text-sm font-extrabold">
          <span className="contents sm:hidden"><DaavaroMark className="size-8" /><bdi className="sr-only" lang="en">Daavaro</bdi></span>
          <span className="hidden sm:inline-flex"><DaavaroLogo className="h-7" /></span>
        </div>
        <div className="ms-auto flex flex-wrap items-center gap-0.5 sm:gap-1.5">
            {hasUrdu && onToggleLanguage && <button type="button" onClick={onToggleLanguage} className={tool}
              aria-label={guest ? 'مینو انگریزی میں دیکھیں' : 'Switch menu language to Urdu'} title={guest ? 'English' : 'اردو'}>
              <span lang={guest ? 'en' : 'ur'}>{guest ? 'English' : 'اردو'}</span>
            </button>}
            {onOpenCustomerAccount && <button type="button" onClick={onOpenCustomerAccount} className={tool}
              aria-label={tr("Customer account")} title={tr("Customer account")}><UserRound className="size-4" aria-hidden="true" /></button>}
            <button type="button" onClick={handleShare} className={tool} aria-label={tr("Share menu")} title={tr("Share menu")}>
              {shareResult?.copied ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
            </button>
            <ThemeToggle className="fl-header-control h-11 w-11" />
          {onGuestPaletteChange && <label title={paletteLabel} className={tool + ' relative cursor-pointer focus-within:outline-2 focus-within:outline-offset-2'}>
            <Palette className="size-4" aria-hidden="true" />
            <select value={guestPalette} aria-label={paletteLabel} onChange={event => onGuestPaletteChange(parseGuestPalette(event.target.value))}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
              {guestPalettes.map(palette => <option key={palette.id} value={palette.id} lang={contentLanguage}>{guest ? palette.urdu : palette.name}</option>)}
            </select>
          </label>}
        </div>
      </div>

      <div data-has-cover={coverUrl ? 'true' : undefined} className="fl-hero relative isolate rounded-2xl bg-olive-deep px-3.5 pb-4 pt-3 text-paper-base sm:rounded-3xl sm:px-6 sm:pb-6 sm:pt-4 lg:min-h-52 lg:px-8">
        {coverUrl && <div className="fl-hero-image pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
          <div className="fl-hero-venue-cover absolute inset-y-0 end-0 w-2/3 bg-cover bg-center opacity-35" style={{ backgroundImage: `url("${coverUrl}")` }} aria-hidden="true" />
        </div>}

        <div className="fl-hero-accent inline-flex min-w-0 max-w-full items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest">
          <UtensilsCrossed className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="break-words">{tr(greeting(new Date().getHours()))} · {tableId ? tr('Table {table}', { table: tableId }) : brandingMode === 'zaqoota_first' ? tr("Daavaro 3D Dining") : tr("Explore our menu")}</span>
        </div>

        <div className="mt-2.5 flex items-center gap-3 sm:mt-4">
          {logoUrl && !logoError && <img src={logoUrl} alt={restaurant.name + ' logo'}
            className="size-10 shrink-0 rounded-xl bg-white/90 object-cover sm:size-14" onError={() => setLogoError(true)} />}
          <div className="min-w-0 flex-1">
            <h1 className="fl-hero-copy break-words font-serif text-[clamp(1.75rem,6vw,4rem)] font-semibold leading-[1.06] tracking-tight">
              <bdi>{restaurant.name}</bdi>
            </h1>
            <p className="fl-hero-copy mt-1 max-w-xl break-words text-xs leading-relaxed sm:mt-2 sm:text-base">
              {restaurant.slogan || (tableId ? tr("Interactive 3D Table Menu") : tr("Explore our menu"))}
            </p>
          </div>
        </div>
      </div>

      {shareResult && (
        <div
          role="status"
          className="absolute top-14 sm:top-20 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-2rem)] bg-white text-olive-deep dark:bg-night-subtle dark:text-cream text-xs font-semibold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2"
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
