const DEFAULT_MENU_ORIGIN = 'https://zaqoota-app.vercel.app';
/** Share/print links must not inherit a localhost or branch-preview origin. */
export function resolvePublicMenuOrigin(configured?: string): string {
  if (!configured) return DEFAULT_MENU_ORIGIN;
  if (import.meta.env.VITE_PERSONAL_TEST === 'true' && configured === 'http://127.0.0.1:4188') return configured;
  try {
    const url = new URL(configured);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
      url.pathname !== '/' || url.hostname === 'localhost' || url.hostname === '127.0.0.1' ||
      url.hostname.endsWith('.run.app') || url.hostname.includes('-git-')) return DEFAULT_MENU_ORIGIN;
    return url.origin;
  } catch { return DEFAULT_MENU_ORIGIN; }
}
export function buildPublicMenuUrl(code: string, table?: string | null): string {
  const url = new URL(`/m/${encodeURIComponent(code)}`, resolvePublicMenuOrigin(import.meta.env.VITE_PUBLIC_MENU_ORIGIN));
  const label = table?.trim();
  if (label) url.searchParams.set('t', label.slice(0, 64));
  return url.href;
}
