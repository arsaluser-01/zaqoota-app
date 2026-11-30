import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { getAuthCallbackRouting } from './authCallbackRouting';

const memory = new Map<string, string>();
const storage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => { memory.set(key, value); },
  removeItem: (key: string) => { memory.delete(key); },
};

afterEach(() => {
  vi.unstubAllGlobals();
  memory.clear();
});

describe('customer callback initialization with the Supabase client', () => {
  it('consumes a menu callback without the marker into customer storage and leaves staff auth untouched', async () => {
    const location = new URL('https://preview.example/m/restaurant-code?t=1#access_token=synthetic-access&refresh_token=synthetic-refresh&expires_in=3600&token_type=bearer');
    const windowMock = {
      location,
      document: { visibilityState: 'visible', addEventListener: vi.fn(), removeEventListener: vi.fn() },
      history: { state: null, replaceState: vi.fn() },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('window', windowMock);
    vi.stubGlobal('document', windowMock.document);

    const fetch = vi.fn(async () => new Response(JSON.stringify({
      id: 'synthetic-customer-id',
      email: 'customer@example.invalid',
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      aud: 'authenticated',
      created_at: '2026-01-01T00:00:00.000Z',
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    const routing = getAuthCallbackRouting(location.pathname);
    const customer = createClient('https://projectref.supabase.co', 'public-test-key', {
      auth: { storageKey: 'zaqoota.customer.auth', storage, persistSession: true, autoRefreshToken: false,
        detectSessionInUrl: routing.customerDetectSessionInUrl },
      global: { fetch },
    });
    const staff = createClient('https://projectref.supabase.co', 'public-test-key', {
      auth: { storage, persistSession: true, autoRefreshToken: false,
        detectSessionInUrl: routing.sharedDetectSessionInUrl },
      global: { fetch },
    });
    const events: string[] = [];
    const { data: { subscription } } = customer.auth.onAuthStateChange((event, session) => {
      if (session?.user.id) events.push(event);
    });

    const [{ data: { session: customerSession } }, { data: { session: staffSession } }] = await Promise.all([
      customer.auth.getSession(), staff.auth.getSession(),
    ]);
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(Boolean(customerSession?.access_token && customerSession.refresh_token)).toBe(true);
    expect(customerSession?.user.email).toBe('customer@example.invalid');
    expect(staffSession).toBeNull();
    expect(memory.has('zaqoota.customer.auth')).toBe(true);
    expect(memory.has('sb-projectref-auth-token')).toBe(false);
    expect(location.pathname).toBe('/m/restaurant-code');
    expect(location.search).toBe('?t=1');
    expect(location.hash).toBe('');
    expect(events).toContain('SIGNED_IN');

    subscription.unsubscribe();
    await customer.auth.dispose();
    await staff.auth.dispose();
  });
});
