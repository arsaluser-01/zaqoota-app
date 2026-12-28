import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrderUnconfirmedError, submitStaffTableOrder, submitTableOrder, toTableOrderLines } from './tableOrders';
import type { CartItem } from '../types/cart';

const { rpc, getSession } = vi.hoisted(() => ({ rpc: vi.fn(), getSession: vi.fn(async () => ({ data: { session: null as object | null } })) }));
vi.mock('./supabase', () => ({ supabase: { rpc }, customerSupabase: { rpc, auth: { getSession } } }));
afterEach(() => { rpc.mockReset(); getSession.mockResolvedValue({ data: { session: null } }); vi.unstubAllGlobals(); });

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
    const items = [{ id: 'demo-dish', name: 'Dish', price: 1, quantity: 1 }];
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
    const items = [{ id: 'fixture-dish', name: 'Dish', price: 1, quantity: 1 }];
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
    const items = [{ id: 'dish-a', name: 'Dish', price: 1, quantity: 21 }, { id: 'dish-b', name: 'Dish', price: 1, quantity: 20 }, { id: 'dish-c', name: 'Dish', price: 1, quantity: 10 }];
    await expect(submitTableOrder('qa-limits', '1', items)).rejects.toThrow(/Reduce.*20/);
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ data: { status: 'submitted', batch: { id: 'valid-limit-batch', batch_no: 1, status: 'submitted' } }, error: null });
    await expect(submitTableOrder('qa-limits', '1', [{ ...items[0], quantity: 20 }, ...items.slice(1)])).resolves.toMatchObject({ status: 'submitted' });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][1].p_lines.map((line: { quantity: number }) => line.quantity)).toEqual([20, 20, 10]);
  });
});

describe('guest order acknowledgement', () => {
  const items = [{ id: 'fixture-dish', name: 'Dish', price: 1, quantity: 1 }];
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
    const items = [{ id: 'synthetic-dish', name: 'Dish', price: 1, quantity: 1 }];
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
    const items = [{ id: 'synthetic-dish', name: 'Dish', price: 1, quantity: 1 }];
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

describe('automatic stamp enrolment on dine-in orders', () => {
  const credential = '00000000-0000-4000-8000-000000000001';
  const items = [{ id: 'test-drink', name: 'Dish', price: 1, quantity: 1 }];
  const receipt = { data: { status: 'submitted', batch: { id: 'test-batch', batch_no: 1, status: 'submitted' } }, error: null };
  const saveOnlyFor = (code: string) => vi.stubGlobal('localStorage', {
    getItem: (key: string) => key === 'zaqoota-loyalty:' + code ? credential : null,
  });

  it.each([false, true])('attaches the existing card to the correct order channel (account=%s)', async useAccount => {
    const code = 'qa-auto-loyalty-' + useAccount;
    saveOnlyFor(code);
    if (useAccount) getSession.mockResolvedValue({ data: { session: {} } });
    rpc.mockResolvedValueOnce(receipt);
    await expect(submitTableOrder(code, '1', items)).resolves.toMatchObject({ status: 'submitted' });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith(
      useAccount ? 'foodlantern_customer_submit_table_order_with_loyalty' : 'foodlantern_submit_table_order_with_loyalty',
      expect.objectContaining({ p_loyalty_credential: credential, p_code: code, p_table: '1' }),
    );
  });

  it('never attaches a card from a different restaurant', async () => {
    saveOnlyFor('other-restaurant');
    rpc.mockResolvedValueOnce(receipt);
    await submitTableOrder('qa-auto-loyalty-different', '1', items);
    expect(rpc.mock.calls[0][0]).toBe('submit_table_order');
    expect(rpc.mock.calls[0][1]).not.toHaveProperty('p_loyalty_credential');
  });

  it('falls back only for a missing RPC and preserves the attempt identity', async () => {
    const code = 'qa-auto-loyalty-old-server';
    saveOnlyFor(code);
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202' } }).mockResolvedValueOnce(receipt);
    await submitTableOrder(code, '1', items);
    const [[, first], [nextRpc, next]] = rpc.mock.calls;
    const { p_loyalty_credential: _, ...firstOrder } = first;
    expect(nextRpc).toBe('submit_table_order');
    expect(next).toEqual(firstOrder);
  });

  it('does not send another request after an uncertain result', async () => {
    const code = 'qa-auto-loyalty-timeout';
    saveOnlyFor(code);
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'TIMEOUT' } }).mockResolvedValueOnce(receipt);
    await expect(submitTableOrder(code, '1', items)).rejects.toThrow();
    expect(rpc).toHaveBeenCalledTimes(1);
    await submitTableOrder(code, '1', items);
    expect(rpc.mock.calls[1]).toEqual(rpc.mock.calls[0]);
  });
});

describe('order result that never arrives', () => {
  const items = [{ id: 'dish-a', quantity: 1, name: 'Dish', price: 1, currency: 'PKR', poster_path: null }] as CartItem[];
  it.each([[0, ''], [504, 'REQUEST_TIMEOUT'], [500, '57014']])('status %s is unknown, and the retry reuses the same key', async (status, code) => {
    rpc.mockResolvedValueOnce({ data: null, status, error: { code, message: 'x' } })
      .mockResolvedValueOnce({ data: { status: 'submitted', replayed: true, batch: { id: 'b', batch_no: 1, status: 'submitted' } }, status: 200, error: null });
    const table = `t${status}`;
    await expect(submitTableOrder('qa-unknown', table, items)).rejects.toBeInstanceOf(OrderUnconfirmedError);
    expect(rpc).toHaveBeenCalledTimes(1);
    await expect(submitTableOrder('qa-unknown', table, items)).resolves.toMatchObject({ status: 'submitted' });
    expect(rpc.mock.calls[1][1].p_idempotency_key).toBe(rpc.mock.calls[0][1].p_idempotency_key);
  });

  it('a clear refusal is not described as unknown', async () => {
    rpc.mockResolvedValueOnce({ data: null, status: 400, error: { code: '22023', message: 'x' } });
    await expect(submitTableOrder('qa-refused', '1', items)).rejects.toThrow('could not accept this order');
  });

  it('a stuck sign-in check stops before sending', async () => {
    vi.useFakeTimers();
    try {
      getSession.mockReturnValueOnce(new Promise(() => {}));
      const outcome = expect(submitTableOrder('qa-stuck', '1', items)).rejects.toThrow('was not sent');
      await vi.advanceTimersByTimeAsync(8_000);
      await outcome;
      expect(rpc).not.toHaveBeenCalled();
    } finally { vi.useRealTimers(); }
  });
});

describe('a price that changed before sending', () => {
  const items = [{ id: 'dish-a', quantity: 1, name: 'Burger', price: 250, currency: 'PKR', poster_path: null },
    { id: 'dish-b', quantity: 2, name: 'Fries', price: 100, currency: 'PKR', poster_path: null }] as CartItem[];
  const ok = { data: { status: 'submitted', replayed: false, batch: { id: 'b', batch_no: 1, status: 'submitted' } }, status: 200, error: null };

  it('reports old and new price, then sends the agreed price with the same key', async () => {
    rpc.mockResolvedValueOnce({ data: { status: 'price_changed', changes: [{ position: 1, unit_price: 999 }] }, status: 200, error: null }).mockResolvedValueOnce(ok);
    const first = await submitTableOrder('qa-price', '1', items);
    expect(first).toEqual({ status: 'price_changed', changes: [{ index: 0, name: 'Burger', previous: 250, current: 999 }] });
    if (first.status !== 'price_changed') throw new Error('unreachable');
    await submitTableOrder('qa-price', '1', items, { acceptedPrices: first.changes });
    const sent = rpc.mock.calls.map(call => call[1]);
    expect(sent.map(call => call.p_lines.map((line: { expected_unit_price: number }) => line.expected_unit_price))).toEqual([[250, 100], [999, 100]]);
    expect(sent[1].p_idempotency_key).toBe(sent[0].p_idempotency_key);
  });

  it('keeps the same key when only the menu price moved, so a lost order is found', async () => {
    rpc.mockResolvedValueOnce({ data: null, status: 504, error: { code: 'REQUEST_TIMEOUT', message: 'x' } }).mockResolvedValueOnce(ok);
    await expect(submitTableOrder('qa-price', '2', items)).rejects.toBeInstanceOf(OrderUnconfirmedError);
    await submitTableOrder('qa-price', '2', [{ ...items[0], price: 999 }, items[1]]);
    expect(rpc.mock.calls[1][1].p_idempotency_key).toBe(rpc.mock.calls[0][1].p_idempotency_key);
  });

  it('never treats an unreadable price answer as sent', async () => {
    rpc.mockResolvedValueOnce({ data: { status: 'price_changed', changes: [{ position: 9 }] }, status: 200, error: null });
    await expect(submitTableOrder('qa-price', '3', items)).rejects.toThrow('could not accept');
  });
});
