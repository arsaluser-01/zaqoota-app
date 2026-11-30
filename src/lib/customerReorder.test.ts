import { describe, expect, it } from 'vitest';
import { buildCustomerReorder, mergeReorderItems } from './customerReorder';

const dish = { id: 'dish-1', category_id: 'cat', name: 'Water', description: '', price: 100, poster_path: null,
  glb_path: null, usdz_path: null, is_available: true, is_archived: false,
  order_options: [{ id: 'size', name: 'Size', kind: 'size' as const, required: true, min_select: 1, max_select: 1,
    is_available: true, choices: [{ id: 'large', name: 'Large', is_available: true, price_override: 180 }] }] };

describe('customer reorder safety', () => {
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
