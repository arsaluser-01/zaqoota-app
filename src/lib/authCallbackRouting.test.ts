import { describe, expect, it } from 'vitest';
import { getAuthCallbackRouting, isCustomerAuthCallback } from './authCallbackRouting';

describe('Supabase callback client isolation', () => {
  it('routes an implicit callback with a token to customer storage even if the marker is absent', () => {
    const routing = getAuthCallbackRouting('/m/restaurant-code');
    expect(routing.customerDetectSessionInUrl(
      new URL('https://preview.example/m/restaurant-code?t=1#access_token=synthetic-token'),
      { access_token: 'synthetic-token' },
    )).toBe(true);
    expect(routing.sharedDetectSessionInUrl).toBe(false);
  });

  const callbackErrors: Record<string, string>[] = [
    {},
    { error: 'access_denied' },
    { error_description: 'expired' },
    { error_code: 'otp_expired' },
  ];

  it.each(callbackErrors)('handles customer callback errors only in customer storage: %o', params => {
    expect(isCustomerAuthCallback(new URL('https://preview.example/m/restaurant-code?t=1'), params)).toBe(
      Object.keys(params).length > 0,
    );
    expect(getAuthCallbackRouting('/m/restaurant-code').sharedDetectSessionInUrl).toBe(false);
  });

  it.each(['/owner', '/reset-password'])('preserves the existing shared callback route %s', pathname => {
    expect(getAuthCallbackRouting(pathname).sharedDetectSessionInUrl).toBe(true);
    expect(isCustomerAuthCallback(new URL(`https://preview.example${pathname}`), { access_token: 'synthetic-token' })).toBe(false);
  });

  it('ignores an unclassified root callback instead of placing it in staff storage', () => {
    expect(isCustomerAuthCallback(new URL('https://preview.example/?access_token=synthetic-token'), { access_token: 'synthetic-token' })).toBe(false);
    expect(getAuthCallbackRouting('/').sharedDetectSessionInUrl).toBe(false);
  });

  it('does not treat the customer marker on a non-menu route as a customer callback', () => {
    expect(isCustomerAuthCallback(new URL('https://preview.example/account?customer_auth=1'), { access_token: 'synthetic-token' })).toBe(false);
    expect(getAuthCallbackRouting('/account').sharedDetectSessionInUrl).toBe(false);
  });
});
