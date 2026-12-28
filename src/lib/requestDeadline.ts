export const REQUEST_TIMEOUT_CODE = 'REQUEST_TIMEOUT';
const readMessage = 'The server took too long to answer. Check your connection and try again.';
const writeMessage = 'The server did not answer in time. Check your connection. If you were saving, refresh to check before trying again.';

/** Time to wait for an answer to start. Uploads and file imports are legitimately slow. */
export function requestTimeoutMs(url: string, method: string): number {
  if (url.includes('/storage/v1/object/') && !/\/object\/(sign|list)\//.test(url)) return 600_000;
  if (url.includes('/functions/v1/menu-import')) return 180_000;
  if (url.includes('/functions/v1/')) return 20_000;
  if (/\/rpc\/(foodlantern_public_menu|get_multilingual_menu|get_public_menu)/.test(url)) return 10_000;
  return method === 'GET' || method === 'HEAD' ? 10_000 : 15_000;
}
const bodyTimeoutMs = 60_000;

/**
 * fetch with a time limit, used by every Supabase request. A silent server becomes an ordinary
 * 504 answer, so each screen shows its normal error and retry instead of waiting forever.
 * Nothing is resent here: a write may already have been saved.
 */
export async function fetchWithDeadline(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const limit = requestTimeoutMs(url, method);
  const parent = init?.signal ?? (input instanceof Request ? input.signal : null);
  const controller = new AbortController();
  const cancel = () => controller.abort(parent?.reason);
  if (parent?.aborted) cancel();
  else parent?.addEventListener('abort', cancel, { once: true });

  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, limit);
  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    clearTimeout(timer);
    // A slow phone may still be downloading. Give the body its own, longer limit; aborting a finished body is harmless.
    if (response.body) setTimeout(() => controller.abort(), Math.max(limit, bodyTimeoutMs));
    return response;
  } catch (error) {
    clearTimeout(timer);
    parent?.removeEventListener('abort', cancel);
    if (!timedOut || parent?.aborted) throw error;
    const read = method === 'GET' || method === 'HEAD';
    return new Response(JSON.stringify({ code: REQUEST_TIMEOUT_CODE, message: read ? readMessage : writeMessage, details: null, hint: null }),
      { status: 504, statusText: 'Gateway Timeout', headers: { 'content-type': 'application/json' } });
  }
}
