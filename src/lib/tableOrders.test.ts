import { afterEach, describe, expect, it, vi } from 'vitest';
import { submitStaffTableOrder, submitTableOrder, toTableOrderLines } from './tableOrders';
import type { CartItem } from '../types/cart';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('./supabase', () => ({ supabase: { rpc }, customerSupabase: null }));
afterEach(() => { rpc.mockReset(); vi.unstubAllGlobals(); });

describe('table order submission payload', () => {
  it('sends dish identity, quantity and selected option IDs only, never client-supplied prices or labels', () => {
    const items = [
      { id: 'dish-a', quantity: 2, sourceId: 'dish-a', optionSelections: { extras: ['lemon', 'ice'], size: ['large'] }, name: 'Untrusted name', price: 0.01, currency: 'PKR', poster_path: null },
      { id: 'dish-bundle', quantity: 1, name: 'Bundle', price: 1, currency: 'PKR', poster_path: null },
    ] as CartItem[];
    expect(toTableOrderLines(items)).toEqual([
      { id: 'dish-a', quantity: 2, selections: [
        { group_id: 'extras', choice_ids: ['ice', 'lemon'] },
        { group_id: 'size', choice_ids: ['large'] },
      ] },
      { id: 'dish-bundle', quantity: 1 },
    ]);
  });

  it('preserves trimmed staff preparation notes while omitting blank notes', () => {
    const items = [
      { id: 'dish-a', sourceId: 'dish-a', quantity: 1, preparationNote: '  sauce on the side  ', name: 'Dish', price: 1, currency: 'PKR', poster_path: null },
      { id: 'dish-b', quantity: 1, preparationNote: '   ', name: 'Dish', price: 1, currency: 'PKR', poster_path: null },
    ] as CartItem[];
    expect(toTableOrderLines(items)).toEqual([
      { id: 'dish-a', quantity: 1, preparation_note: 'sauce on the side' },
      { id: 'dish-b', quantity: 1 },
    ]);
  });
});

describe('order retry with storage that can be read but not written', () => {
  it('reuses the pending key after a lost response, then gives a deliberate new order a new key', async () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => '{}',
      setItem: () => { throw new Error('Browser storage is full'); },
    });
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'TIMEOUT' } })
      .mockResolvedValueOnce({ data: { status: 'submitted', replayed: true, batch: { id: 'qa-replayed-batch' } }, error: null })
      .mockResolvedValueOnce({ data: { status: 'submitted', batch: { id: 'qa-new-batch' } }, error: null });
    const items = [{ id: 'demo-dish', quantity: 1 }];
    await expect(submitStaffTableOrder('qa-retry-restaurant', 'qa-table', items)).resolves
      .toMatchObject({ errorCode: 'TIMEOUT' });
    await expect(submitStaffTableOrder('qa-retry-restaurant', 'qa-table', items)).resolves
      .toMatchObject({ data: { status: 'submitted', replayed: true } });
    await submitStaffTableOrder('qa-retry-restaurant', 'qa-table', items);
    const keys = rpc.mock.calls.map(([, request]) => request.p_idempotency_key);
    expect(keys).toHaveLength(3);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[1]);
  });
});


describe('staff order acknowledgement', () => {
  it('keeps the pending retry key when the server sends no usable batch', async () => {
    const items = [{ id: 'fixture-dish', quantity: 1 }];
    rpc.mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { status: 'submitted' }, error: null })
      .mockResolvedValueOnce({ data: { status: 'submitted', batch: { id: 'fixture-batch' } }, error: null });
    await expect(submitStaffTableOrder('qa-missing-ack', '1', items)).resolves.toEqual({ data: null });
    await submitStaffTableOrder('qa-missing-ack', '1', items);
    await submitStaffTableOrder('qa-missing-ack', '1', items);
    expect(new Set(rpc.mock.calls.map(([, request]) => request.p_idempotency_key)).size).toBe(1);
  });
  it('preserves an error when the transport did not supply a code', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Connection lost' } });
    await expect(submitStaffTableOrder('qa-uncoded-error', '1', [{ id: 'fixture-dish', quantity: 1 }])).resolves
      .toEqual({ data: null, errorCode: 'REQUEST_FAILED' });
  });
});

describe('guest order limit preflight', () => {
  it('does not send an oversized draft, then submits normally after correction', async () => {
    const items = [{ id: 'dish-a', quantity: 21 }, { id: 'dish-b', quantity: 20 }, { id: 'dish-c', quantity: 10 }];
    await expect(submitTableOrder('qa-limits', '1', items)).rejects.toThrow(/Reduce.*20/);
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ data: { status: 'submitted', batch: { id: 'valid-limit-batch', batch_no: 1, status: 'submitted' } }, error: null });
    await expect(submitTableOrder('qa-limits', '1', [{ ...items[0], quantity: 20 }, ...items.slice(1)])).resolves.toMatchObject({ status: 'submitted' });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][1].p_lines.map((line: { quantity: number }) => line.quantity)).toEqual([20, 20, 10]);
  });
});

describe('guest order acknowledgement', () => {
  const items = [{ id: 'fixture-dish', quantity: 1 }];
  const received = { status: 'submitted', batch: { id: 'receipt', batch_no: 2, status: 'submitted' } };

  it.each([
    null,
    { status: 'unknown' },
    { status: 'submitted' },
    { status: 'submitted', batch: { id: ' ', batch_no: 2, status: 'submitted' } },
    { status: 'submitted', batch: { id: 'receipt', batch_no: 0, status: 'submitted' } },
    { status: 'submitted', batch: { id: 'receipt', batch_no: 2, status: 'unknown' } },
  ])('keeps the same attempt when no valid receipt arrives: %j', async data => {
    rpc.mockResolvedValueOnce({ data, error: null })
      .mockResolvedValueOnce({ data: { ...received, replayed: true }, error: null })
      .mockResolvedValueOnce({ data: received, error: null });
    await expect(submitTableOrder('qa-no-guest-ack', '2', items)).rejects.toThrow(/Your selection was kept/);
    await expect(submitTableOrder('qa-no-guest-ack', '2', items)).resolves.toMatchObject({ ...received, replayed: true });
    await submitTableOrder('qa-no-guest-ack', '2', items);
    const keys = rpc.mock.calls.map(([, request]) => request.p_idempotency_key);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[1]);
  });

  it.each(['unavailable', 'limited'])('preserves the explicit %s result without clearing the retry key', async status => {
    rpc.mockResolvedValueOnce({ data: { status }, error: null }).mockResolvedValueOnce({ data: received, error: null });
    await expect(submitTableOrder('qa-guest-explicit-status', '5', items)).resolves.toEqual({ status });
    await submitTableOrder('qa-guest-explicit-status', '5', items);
    expect(rpc.mock.calls[0][1].p_idempotency_key).toBe(rpc.mock.calls[1][1].p_idempotency_key);
  });

  it.each(['confirmed', 'served', 'cancelled'])('recognizes a replayed %s receipt', async status => {
    const batch = { ...received.batch, status };
    rpc.mockResolvedValueOnce({ data: { status: 'submitted', replayed: true, batch }, error: null });
    await expect(submitTableOrder('qa-guest-existing-receipt', '4', items))
      .resolves.toEqual({ status: 'submitted', replayed: true, batch });
  });
});


describe('deferred guest receipt handling', () => {
  it('keeps the deferred attempt through a malformed receipt and releases only when handled', async () => {
    const option = { deferAttemptRelease: true };
    const items = [{ id: 'synthetic-dish', quantity: 1 }];
    const received = { status: 'submitted', batch: { id: 'receipt', batch_no: 1, status: 'submitted' } };
    rpc.mockResolvedValueOnce({ data: { status: 'submitted' }, error: null })
      .mockResolvedValue({ data: received, error: null });
    await expect(submitTableOrder('qa-drawer-unclear-ack', '1', items, option)).rejects.toThrow(/Your selection was kept/);
    const handled = await submitTableOrder('qa-drawer-unclear-ack', '1', items, option);
    if (handled.status !== 'submitted') throw new Error('Expected a receipt');
    handled.releaseAttempt?.();
    await submitTableOrder('qa-drawer-unclear-ack', '1', items, option);
    const keys = rpc.mock.calls.map(([, request]) => request.p_idempotency_key);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[1]).not.toBe(keys[2]);
  });

  it('retries the same attempt after a drawer unmount and does not let its stale handle release a newer key', async () => {
    const option = { deferAttemptRelease: true };
    const items = [{ id: 'synthetic-dish', quantity: 1 }];
    const received = { status: 'submitted', batch: { id: 'receipt', batch_no: 1, status: 'submitted' } };
    rpc.mockResolvedValue({ data: received, error: null });
    const abandoned = await submitTableOrder('qa-drawer-unmount', '1', items, option);
    const recovered = await submitTableOrder('qa-drawer-unmount', '1', items, option);
    if (abandoned.status !== 'submitted' || recovered.status !== 'submitted') throw new Error('Expected a receipt');
    expect(recovered.releaseAttempt).toBeTypeOf('function');
    recovered.releaseAttempt?.();
    await submitTableOrder('qa-drawer-unmount', '1', items, option);
    abandoned.releaseAttempt?.();
    await submitTableOrder('qa-drawer-unmount', '1', items, option);
    const keys = rpc.mock.calls.map(([, request]) => request.p_idempotency_key);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[1]);
    expect(keys[3]).toBe(keys[2]);
  });
});
