import { describe, expect, it } from 'vitest';
import { bundleCartItem, estimateOfferPrice, pricedDishes, snapshotDelay, type OfferSnapshot } from './offers';
import { calculateCartTotals, reconcileLocalCart } from './cart';
import type { MenuItem } from '../types/menu';

const dish: MenuItem = { id: 'dish', category_id: 'menu', name: 'Burger', price: 100,
  description: '', poster_path: null, glb_path: null, usdz_path: null };
const snapshot: OfferSnapshot = {
  as_of: '2026-11-26T10:00:00Z', refresh_at: '2026-11-26T10:05:00Z',
  discounts: [{ id: 'discount', dish_id: 'dish', title: 'Lunch', original: 100, price: 80 }],
  bundles: [{ id: 'bundle1', title: 'Lunch bundle', original: 200, separate: 160, price: 150,
    contents: [{ name: 'Burger', quantity: 2 }], poster_path: null }],
};

describe('menu offers', () => {
  it('previews percentage, fixed and bundle prices with minor-unit rounding', () => {
    expect(estimateOfferPrice(10005, 'percent', 12.5)).toBe(8754);
    expect(estimateOfferPrice(10000, 'fixed', 25)).toBe(7500);
    expect(estimateOfferPrice(20000, 'bundle', 150)).toBe(15000);
    expect(estimateOfferPrice(10000, 'fixed', 125)).toBeNull();
    expect(estimateOfferPrice(10000, 'bundle', 100)).toBeNull();
    expect(estimateOfferPrice(10000, 'percent', 101)).toBeNull();
  });

  it('rejects a discount quote when the underlying price changed and hides unavailable dishes', () => {
    expect(pricedDishes([{ ...dish, price: 101 }], snapshot)[0].price).toBe(101);
    expect(pricedDishes([{ ...dish, price: 1.005 }], null)[0].price).toBe(1.01);
    expect(pricedDishes([{ ...dish, is_available: false }], snapshot)).toEqual([]);
    expect(snapshotDelay(snapshot)).toBe(300000);
    expect(snapshotDelay({ ...snapshot, refresh_at: null })).toBeNull();
  });

  it('revalidates an expired discount and removes an unavailable bundle without losing dish quantity', () => {
    const priced = pricedDishes([dish], snapshot);
    const bundle = bundleCartItem(snapshot.bundles[0]);
    const stored = [...priced, bundle].map(item => ({ ...item, currency: 'PKR', quantity: 2 }));
    expect(calculateCartTotals(stored)).toEqual({ totalCount: 4, totalAmount: 460 });
    const refreshed = reconcileLocalCart(stored, [dish], 'PKR');
    expect(refreshed.changed).toBe(true);
    expect(refreshed.items).toHaveLength(1);
    expect(refreshed.items[0]).toMatchObject({ id: 'dish', price: 100, quantity: 2 });
    expect(refreshed.items[0].offer).toBeUndefined();
  });

  it('retains bundle contents, single-unit price and rounding for checkout', () => {
    const bundle = { ...bundleCartItem(snapshot.bundles[0]), currency: 'PKR', quantity: 3, price: 150.12 };
    const current = reconcileLocalCart([bundle], [bundle], 'PKR').items[0];
    expect(current.offer?.contents).toEqual([{ name: 'Burger', quantity: 2 }]);
    expect(calculateCartTotals([current]).totalAmount).toBe(450.36);
  });
});
