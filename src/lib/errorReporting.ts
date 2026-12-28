/**
 * Sends crash reports to Sentry only when VITE_SENTRY_DSN is set. Uses its plain HTTP format, so no
 * library is added. Reports carry no address, table, account, order or typed text.
 */
type Report = { name: string; message: string; frames: { filename: string; function: string; lineno: number; colno: number }[]; area: string };
const maxReports = 5;
const sent = new Set<string>();

export function reportingEndpoint(dsn: string | undefined): string | null {
  try {
    const url = new URL(dsn ?? '');
    const project = url.pathname.replace(/^\/+/, '');
    if (url.protocol !== 'https:' || !url.username || !/^\d+$/.test(project)) return null;
    return `https://${url.host}/api/${project}/envelope/?sentry_version=7&sentry_key=${encodeURIComponent(url.username)}`;
  } catch { return null; }
}

/** Remove anything that could identify a person, visit or restaurant. */
export function scrub(text: string): string {
  return text
    .replace(/https?:\/\/[^\s"')]+/gi, '[link]')
    .replace(/[^\s@"'(]+@[^\s@"')]+\.[a-z]{2,}/gi, '[email]')
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]')
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '[id]')
    .replace(/"[^"]*"|“[^”]*”/g, '"…"')
    .replace(/\+?\d[\d\s-]{5,}\d/g, '[number]')
    .slice(0, 300);
}

export function buildReport(error: unknown, path: string): Report {
  const known = error instanceof Error ? error : new Error(typeof error === 'string' ? error : 'Unknown error');
  const frames = [...(known.stack ?? '').matchAll(/(?:at (?:async )?([\w$.<>]+) \()?https?:\/\/[^/\s]+(\/assets\/[\w.-]+\.m?js):(\d+):(\d+)/g)]
    .slice(0, 20).map(m => ({ filename: m[2], function: m[1] ?? '?', lineno: Number(m[3]), colno: Number(m[4]) })).reverse();
  const first = path.split('/')[1] ?? '';
  const area = ['admin', 'owner', 'staff', 'login', 'signup', 'account', 'm'].includes(first) ? first : 'other';
  return { name: known.name.slice(0, 60), message: scrub(known.message), frames, area };
}

export function reportError(error: unknown): void {
  try {
    const endpoint = reportingEndpoint(import.meta.env.VITE_SENTRY_DSN as string | undefined);
    if (!endpoint) return;
    const report = buildReport(error, window.location.pathname);
    const fingerprint = `${report.name}:${report.message}`;
    if (sent.has(fingerprint) || sent.size >= maxReports) return;
    sent.add(fingerprint);
    const id = crypto.randomUUID().replace(/-/g, '');
    const now = new Date().toISOString();
    const event = {
      event_id: id, timestamp: now, platform: 'javascript', level: 'error', environment: import.meta.env.MODE,
      tags: { area: report.area },
      exception: { values: [{ type: report.name, value: report.message, stacktrace: { frames: report.frames } }] },
    };
    const body = [{ event_id: id, sent_at: now }, { type: 'event' }, event].map(part => JSON.stringify(part)).join('\n');
    void fetch(endpoint, { method: 'POST', body, keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => {});
  } catch { /* Reporting must never cause another error. */ }
}

/** Everyday network trouble and cancelled requests are shown on screen, not reported as faults. */
export function isExpectedFailure(error: unknown): boolean {
  const name = (error as { name?: unknown } | null)?.name;
  const message = String((error as { message?: unknown } | null)?.message ?? error ?? '');
  return name === 'AbortError' || name === 'TimeoutError' || name === 'NotAllowedError'
    || /failed to fetch|load failed|networkerror|ResizeObserver loop|^Script error\.?$/i.test(message) && !/dynamically imported/i.test(message);
}

export function installErrorReporting(): void {
  window.addEventListener('error', event => { const e = event.error ?? event.message; if (!isExpectedFailure(e)) reportError(e); });
  window.addEventListener('unhandledrejection', event => { if (!isExpectedFailure(event.reason)) reportError(event.reason); });
}
