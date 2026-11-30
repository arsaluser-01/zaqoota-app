import { describe, expect, it } from 'vitest';
import { getAuthCallbackRouting } from './authCallbackRouting';

describe('Supabase callback client isolation', () => {
  it('assigns an explicit customer callback only to customer storage', () => {
    expect(getAuthCallbackRouting('/m/restaurant-code', '?code=synthetic-code&t=1&customer_auth=1')).toEqual({
      customerDetectSessionInUrl: true,
      sharedDetectSessionInUrl: false,
    });
  });

  it.each(['', '?customer_auth=0', '?customer_auth=true', '?code=auth-code']) (
    'does not process missing or invalid customer callbacks on menu routes: %s', search => {
      expect(getAuthCallbackRouting('/m/restaurant-code', search)).toEqual({
        customerDetectSessionInUrl: false,
        sharedDetectSessionInUrl: false,
      });
    },
  );

  it.each(['/owner', '/reset-password'])('preserves the existing shared callback route %s', pathname => {
    expect(getAuthCallbackRouting(pathname, '?code=staff-or-owner-code')).toEqual({
      customerDetectSessionInUrl: false,
      sharedDetectSessionInUrl: true,
    });
  });

  it('ignores an unclassified root callback instead of placing it in staff storage', () => {
    expect(getAuthCallbackRouting('/', '?code=unclassified-code')).toEqual({
      customerDetectSessionInUrl: false,
      sharedDetectSessionInUrl: false,
    });
  });

  it('does not treat the customer marker on a non-menu route as a customer callback', () => {
    expect(getAuthCallbackRouting('/account', '?customer_auth=1&code=synthetic-code')).toEqual({
      customerDetectSessionInUrl: false,
      sharedDetectSessionInUrl: false,
    });
  });
});
