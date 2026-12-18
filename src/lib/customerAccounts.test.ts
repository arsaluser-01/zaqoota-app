import { getAuthCallbackRouting, isCustomerAuthCallback } from './authCallbackRouting';
import { parseRoute } from './routes';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { client } = vi.hoisted(() => ({
  client: { auth: { getSession: vi.fn(), signInWithOtp: vi.fn() }, from: vi.fn(), rpc: vi.fn() },
}));
vi.mock('./supabase', () => ({ customerSupabase: client }));

import { buildCustomerAuthRedirect, readCustomerFavorites, readCustomerOrderHistory, requestCustomerSignInLink, writeCustomerFavorite } from './customerAccounts';

describe('optional customer accounts', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('scopes favorite reads to the selected restaurant and returns no guest data', async () => {
    client.auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    expect(await readCustomerFavorites('demo')).toBeNull();
    expect(client.from).not.toHaveBeenCalled();

    client.auth.getSession.mockResolvedValueOnce({ data: { session: { user: { id: 'customer-1' } } }, error: null });
    const eq = vi.fn().mockResolvedValue({ data: [{ menu_item_id: 'dish-1' }, { menu_item_id: 'dish-1' }], error: null });
    client.from.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) });
    expect(await readCustomerFavorites('demo')).toEqual(['dish-1']);
    expect(client.from).toHaveBeenCalledWith('customer_favorites');
    expect(eq).toHaveBeenCalledWith('restaurant_code', 'demo');
  });

  it('writes only the current authenticated user and reads bounded restaurant history', async () => {
    client.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'customer-2' } } }, error: null });
    const insert = vi.fn().mockResolvedValue({ error: null });
    client.from.mockReturnValue({ insert });
    await writeCustomerFavorite('restaurant-b', 'dish-2', true);
    expect(insert).toHaveBeenCalledWith({ user_id: 'customer-2', restaurant_code: 'restaurant-b', menu_item_id: 'dish-2' });
    client.rpc.mockResolvedValueOnce({ data: [], error: null });
    expect(await readCustomerOrderHistory('restaurant-b')).toEqual([]);
    expect(client.rpc).toHaveBeenCalledWith('customer_order_history', { p_code: 'restaurant-b', p_limit: 20 });
  });

  it('does not turn a failed order history response into an empty list', async () => {
    client.auth.getSession.mockResolvedValueOnce({ data: { session: { user: { id: 'customer-2' } } }, error: null });
    client.rpc.mockResolvedValueOnce({ data: null, error: null });
    await expect(readCustomerOrderHistory('restaurant-b', 'customer-2')).rejects.toThrow('Order history was not available.');
  });

  it('validates same-origin magic-link return paths and requests optional account creation', async () => {
    vi.stubGlobal('window', { location: { origin: 'https://preview.example' } });
    client.auth.signInWithOtp.mockResolvedValue({ error: null });
    await requestCustomerSignInLink(' Guest@Example.com ', '/m/demo?t=1&customer_auth=1');
    expect(client.auth.signInWithOtp).toHaveBeenCalledWith({ email: 'guest@example.com', options: {
      emailRedirectTo: 'https://preview.example/m/demo?t=1&customer_auth=1', shouldCreateUser: true,
    } });
    await expect(requestCustomerSignInLink('guest@example.com', 'https://attacker.example/')).rejects.toThrow('not allowed');
    vi.unstubAllGlobals();
  });

  it('builds the customer callback on the current stable preview and preserves the table context', () => {
    expect(buildCustomerAuthRedirect('https://codex-commercial-demo.zaqoota-app.pages.dev', 'fdf1f480', '1'))
      .toBe('https://codex-commercial-demo.zaqoota-app.pages.dev/m/fdf1f480?t=1&customer_auth=1');
    expect(buildCustomerAuthRedirect('https://codex-commercial-demo.zaqoota-app.pages.dev', 'fdf1f480', null))
      .toBe('https://codex-commercial-demo.zaqoota-app.pages.dev/m/fdf1f480?customer_auth=1');
  });
});

it('keeps standalone callbacks on the customer-only menu path and renders the account', () => {
  const callback = new URL(buildCustomerAuthRedirect('https://preview.example', '', null));
  expect(callback.origin).toBe('https://preview.example');
  expect(callback.pathname).toBe('/m/demo');
  expect(callback.searchParams.get('customer_auth')).toBe('1');
  expect(callback.searchParams.has('t')).toBe(false);
  expect(isCustomerAuthCallback(callback, { access_token: 'synthetic-token' })).toBe(true);
  expect(getAuthCallbackRouting(callback.pathname).sharedDetectSessionInUrl).toBe(false);
  expect(parseRoute(callback.pathname, callback.search)).toEqual({ type: 'customer-account', code: '', tableId: null });
  expect(parseRoute('/m/demo', '?customer_return=account').type).toBe('menu');
  expect(parseRoute('/m/actual', callback.search).type).toBe('menu');
});
