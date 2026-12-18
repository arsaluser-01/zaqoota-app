import type { MenuLanguage } from './menuLanguage';
const key = (code: string) => `foodlantern:guest-language:${encodeURIComponent(code.toLowerCase())}`;
export function readGuestLanguage(code: string): MenuLanguage {
  if (!code || typeof window === 'undefined') return 'original';
  try { return window.localStorage.getItem(key(code)) === 'ur' ? 'ur' : 'original'; }
  catch { return 'original'; }
}
export function storeGuestLanguage(code: string, language: MenuLanguage): void {
  if (!code || typeof window === 'undefined') return;
  try {
    if (language === 'ur') window.localStorage.setItem(key(code), 'ur');
    else window.localStorage.removeItem(key(code));
  } catch { /* The current view still applies the switch in memory. */ }
}
