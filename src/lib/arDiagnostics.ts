/** Explicit opt-in, local/staging only. No URL, error text, dish/user identifiers,
 * persistent storage or remote telemetry. Production cannot enable this switch. */
export function allowArDiagnostics(dev: boolean, backend: string | undefined, search: string) {
  return new URLSearchParams(search).get('arDebug') === '1' &&
    (dev || backend === 'https://xhmjsqpegnmexqasjuvr.supabase.co');
}

export function alertVisibility(element: HTMLElement | null) {
  if (!element) return { alertExists: false, alertVisible: false };
  const r = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  let clipped = false;
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const p = parent.getBoundingClientRect(), s = getComputedStyle(parent);
    if ((/auto|scroll|hidden|clip/.test(s.overflowY) && (r.top < p.top || r.bottom > p.bottom)) ||
        (/auto|scroll|hidden|clip/.test(s.overflowX) && (r.left < p.left || r.right > p.right))) clipped = true;
  }
  return { alertExists: true, alertVisible: !clipped && r.width > 0 && r.height > 0 &&
    r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth &&
    style.display !== 'none' && style.visibility !== 'hidden' };
}

export function safeArErrorName(error: unknown): string {
  const name = error && typeof error === 'object' ? (error as { name?: unknown }).name : undefined;
  return name === 'NotAllowedError' || name === 'SecurityError' || name === 'NotSupportedError' ? name : 'OtherError';
}
