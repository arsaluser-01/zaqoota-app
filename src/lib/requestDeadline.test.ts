import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fetchWithDeadline, requestTimeoutMs, REQUEST_TIMEOUT_CODE } from './requestDeadline';

const silent = () => vi.fn((_: unknown, init: RequestInit) => new Promise<Response>((_, reject) => {
  init.signal!.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
}));
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('turns a silent server into one clear 504 answer and never resends', async () => {
  const fetcher = silent(); vi.stubGlobal('fetch', fetcher);
  const pending = fetchWithDeadline('https://x.test/rest/v1/rpc/submit_table_order', { method: 'POST' });
  await vi.advanceTimersByTimeAsync(15_000);
  const response = await pending;
  expect(response.status).toBe(504);
  expect(await response.json()).toMatchObject({ code: REQUEST_TIMEOUT_CODE });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('keeps a cancelled request a cancellation, not a timeout', async () => {
  vi.stubGlobal('fetch', silent());
  const scope = new AbortController();
  const pending = fetchWithDeadline('https://x.test/rest/v1/items', { signal: scope.signal });
  const outcome = expect(pending).rejects.toThrow('Aborted');
  scope.abort();
  await outcome;
});

it('passes answers and network failures through unchanged', async () => {
  const answer = new Response('{}');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(answer).mockRejectedValueOnce(new TypeError('Failed to fetch')));
  expect(await fetchWithDeadline('https://x.test/a')).toBe(answer);
  await expect(fetchWithDeadline('https://x.test/a')).rejects.toThrow('Failed to fetch');
});

it('allows large uploads and imports more time than menus', () => {
  expect(requestTimeoutMs('https://x.test/storage/v1/object/models/a.glb', 'POST')).toBe(600_000);
  expect(requestTimeoutMs('https://x.test/storage/v1/object/sign/models/a.glb', 'POST')).toBe(15_000);
  expect(requestTimeoutMs('https://x.test/functions/v1/menu-import', 'POST')).toBe(180_000);
  expect(requestTimeoutMs('https://x.test/rest/v1/rpc/foodlantern_public_menu_with_placements', 'POST')).toBe(10_000);
});
