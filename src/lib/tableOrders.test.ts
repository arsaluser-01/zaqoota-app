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
      .mockResolvedValueOnce({ data: { status: 'submitted', replayed: true }, error: null })
      .mockResolvedValueOnce({ data: { status: 'submitted' }, error: null });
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

describe('customer retries when two diners submit close together', () => {
  it('keeps the same session token and submission key while paced and rotates the key after success', async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    rpc.mockResolvedValueOnce({ data: { status: 'limited' }, error: null })
      .mockResolvedValueOnce({ data: { status: 'submitted' }, error: null })
      .mockResolvedValueOnce({ data: { status: 'submitted' }, error: null });
    const items = [{ id: 'paced-dish', quantity: 1 }];
    const submit = () => submitTableOrder('qa-concurrent-retry', 'table-11', items);

    await expect(submit()).resolves.toMatchObject({ status: 'limited' });
    await expect(submit()).resolves.toMatchObject({ status: 'submitted' });
    await expect(submit()).resolves.toMatchObject({ status: 'submitted' });
    const wire = rpc.mock.calls.map(([, request]) => request);
    expect(wire).toHaveLength(3);
    expect(wire[1].p_idempotency_key).toBe(wire[0].p_idempotency_key);
    expect(wire[2].p_idempotency_key).not.toBe(wire[1].p_idempotency_key);
    expect(new Set(wire.map(request => request.p_access_token)).size).toBe(1);
  });
});
