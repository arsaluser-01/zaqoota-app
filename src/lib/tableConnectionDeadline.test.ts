import { expect, test } from 'vitest';
import { withTableConnectionDeadline } from './tableConnectionDeadline';

test('returns the successful table lookup without aborting it', async () => {
  const parent = new AbortController();
  let requestSignal: AbortSignal | undefined;
  await expect(withTableConnectionDeadline(async signal => {
    requestSignal = signal;
    return { session_id: 'sandbox-table' };
  }, parent.signal, 1000)).resolves.toEqual({ session_id: 'sandbox-table' });
  parent.abort();
  expect(requestSignal?.aborted).toBe(false);
});

test('a request that never settles is timed out and aborted', async () => {
  let requestSignal: AbortSignal | undefined;
  await expect(withTableConnectionDeadline(signal => {
    requestSignal = signal;
    return new Promise(() => {});
  }, new AbortController().signal, 15)).rejects.toHaveProperty('name', 'TimeoutError');
  expect(requestSignal?.aborted).toBe(true);
});

test('ordinary request errors are passed back to the caller', async () => {
  await expect(withTableConnectionDeadline(async () => { throw new Error('Offline'); }, new AbortController().signal, 1000)).rejects.toThrow('Offline');
});

test('closing or switching the cart aborts an active attempt', async () => {
  const parent = new AbortController();
  let requestSignal: AbortSignal | undefined;
  const operation = withTableConnectionDeadline(signal => {
    requestSignal = signal;
    return new Promise(() => {});
  }, parent.signal, 1000);
  await Promise.resolve();
  parent.abort();
  await expect(operation).rejects.toHaveProperty('name', 'AbortError');
  expect(requestSignal?.aborted).toBe(true);
});

test('a retry can succeed independently after the previous attempt timed out', async () => {
  await expect(withTableConnectionDeadline(() => new Promise(() => {}), new AbortController().signal, 15)).rejects.toHaveProperty('name', 'TimeoutError');
  await expect(withTableConnectionDeadline(async () => 'ready', new AbortController().signal, 1000)).resolves.toBe('ready');
});
