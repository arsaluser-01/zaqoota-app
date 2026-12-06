import { describe, expect, it } from 'vitest';
import { buildCustomerReorder, mergeReorderItems, prepareCustomerReorder } from './customerReorder';

const dish = { id: 'dish-1', category_id: 'cat', name: 'Water', description: '', price: 100, poster_path: null,
  glb_path: null, usdz_path: null, is_available: true, is_archived: false,
  order_options: [{ id: 'size', name: 'Size', kind: 'size' as const, required: true, min_select: 1, max_select: 1,
    is_available: true, choices: [{ id: 'large', name: 'Large', is_available: true, price_override: 180 }] }] };

describe('customer reorder safety', () => {
  const previousDish = (quantity = 1) => ({ menu_item_id: 'dish-1', offer_id: null, quantity, components: [] });
  const previousBundle = (id: string) => ({ menu_item_id: null, offer_id: id, quantity: 1, components: [] });
  const existing = { id: 'existing', name: 'Existing cart item', price: 70, currency: 'PKR', poster_path: null, quantity: 1 };
  const offers = { as_of: 'now', refresh_at: null, discounts: [], bundles: [{
    id: 'current-bundle', title: 'Current Meal', original: 240, separate: 200, price: 150, poster_path: null,
    contents: [{ id: 'dish-1', name: 'Water', quantity: 1 }],
  }] };

  it('leaves the current cart untouched when nothing can be added, without implying anything was restored', () => {
    const cart = [existing];
    const result = prepareCustomerReorder(cart, { lines: [previousDish(), previousBundle('expired')] }, [dish], offers, 'PKR');
    expect(result.kind).toBe('empty');
    expect(result.notice).toMatch(/none.+added/i);
    expect(result).not.toHaveProperty('items');
    expect(cart).toEqual([existing]);
  });

  it('keeps the valid bundle, skips a dish with a newly required choice and an expired bundle, and preserves the cart', () => {
    const result = prepareCustomerReorder([existing], { lines: [previousDish(), previousBundle('expired'), previousBundle('current-bundle')] }, [dish], offers, 'PKR');
    expect(result.kind).toBe('ready');
    if (result.kind !== 'ready') throw new Error(result.notice);
    expect(result.notice).toMatch(/2 previous items were.+skipped/);
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toEqual(existing);
    expect(result.items[1]).toMatchObject({ price: 150, offer: { title: 'Current Meal' } });
  });

  it('does not partially mutate the cart when a reorder exceeds a quantity limit', () => {
    const cart = [{ ...existing, id: 'dish-1', quantity: 20 }];
    const result = prepareCustomerReorder(cart, { lines: [previousBundle('current-bundle'), previousDish()] }, [{ ...dish, order_options: [] }], offers, 'PKR');
    expect(result.kind).toBe('limit');
    expect(result).not.toHaveProperty('items');
    expect(cart).toHaveLength(1);
    expect(cart[0].quantity).toBe(20);
  });
  it('rebuilds saved choices against the current menu price and drops unavailable dishes', () => {
    const result = buildCustomerReorder({ lines: [
      { menu_item_id: 'dish-1', offer_id: null, quantity: 1, components: [{ group_id: 'size', choice_id: 'large' }] },
      { menu_item_id: 'removed', offer_id: null, quantity: 1, components: [] },
    ] }, [dish], null, 'PKR');
    expect(result.items).toHaveLength(1);
    expect(result.items[0].optionSelections).toEqual({ size: ['large'] });
    expect(result.items[0].price).toBe(180);
    expect(result.unavailable).toBe(1);
  });

  it('restores a bundle only from the current active offer snapshot', () => {
    const result = buildCustomerReorder({ lines: [
      { menu_item_id: null, offer_id: 'bundle-1', quantity: 1, components: [] },
      { menu_item_id: null, offer_id: 'expired-bundle', quantity: 1, components: [] },
    ] }, [], { as_of: 'now', refresh_at: null, discounts: [], bundles: [{
      id: 'bundle-1', title: 'Current Meal', original: 1200, separate: 1100, price: 950, poster_path: null,
      contents: [{ id: 'dish-1', name: 'Water', quantity: 1 }],
    }] }, 'PKR');
    expect(result.items).toHaveLength(1);
    expect(result.items[0].price).toBe(950);
    expect(result.items[0].offer?.title).toBe('Current Meal');
    expect(result.unavailable).toBe(1);
  });

  it('rejects a merged selection above central order line or unit limits', () => {
    const line = (id: string, quantity = 1) => ({ id, name: id, price: 1, currency: 'PKR', poster_path: null, quantity });
    expect(mergeReorderItems([line('a', 20)], [line('a')])).toBeNull();
    expect(mergeReorderItems(Array.from({ length: 20 }, (_, i) => line(String(i))), [line('extra')])).toBeNull();
  });
});
