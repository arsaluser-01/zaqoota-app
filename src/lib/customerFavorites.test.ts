import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCustomerFavorites, toggleCustomerFavorite } from './customerFavorites';

describe('customer favorites', () => {
  let values: Map<string, string>;
  beforeEach(() => {
    values = new Map();
    vi.stubGlobal('window', { localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('saves and removes device-local favorites by restaurant', () => {
    expect(toggleCustomerFavorite('restaurant-a', 17)).toEqual(['17']);
    expect(getCustomerFavorites('restaurant-a')).toEqual(['17']);
    expect(getCustomerFavorites('restaurant-b')).toEqual([]);
    expect(toggleCustomerFavorite('restaurant-a', 17)).toEqual([]);
  });

  it('ignores malformed or non-string storage values', () => {
    window.localStorage.setItem('zaqoota:customer-favorites:restaurant-a', '{');
    expect(getCustomerFavorites('restaurant-a')).toEqual([]);
    window.localStorage.setItem('zaqoota:customer-favorites:restaurant-a', '["1", 2, "1"]');
    expect(getCustomerFavorites('restaurant-a')).toEqual(['1']);
  });
});
