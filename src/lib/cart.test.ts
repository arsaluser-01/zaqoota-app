import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reconcileLocalCart, calculateCartTotals, applyBundleUpgrade, getLocalCart, saveLocalCart, clearLocalCart, localCartScope, remainingSubmittedCartItems, removeAcknowledgedCartItems } from './cart';
import { MenuItem } from '../types/menu';
import { CartItem } from '../types/cart';

const dish: MenuItem = { id: 'dish', category_id: 'category', name: 'Fresh name', description: '',
  price: 550, poster_path: 'new.jpg', glb_path: null, usdz_path: null };
const saved: CartItem = { id: 'dish', name: 'Old name', price: 450, poster_path: 'old.jpg', currency: 'PKR', quantity: 2 };
describe('saved local selection reconciliation', () => {
  it('refreshes snapshots and recalculates estimates without losing quantities', () => {
    const result = reconcileLocalCart([saved], [dish], 'PKR');
    expect(result.changed).toBe(true);
    expect(result.items[0]).toMatchObject({ name: 'Fresh name', price: 550, quantity: 2, poster_path: 'new.jpg' });
    expect(calculateCartTotals(result.items).totalAmount).toBe(1100);
    expect(saved.price).toBe(450);
  });
  it('removes deleted, unavailable or archived dishes omitted by the public RPC', () => {
    expect(reconcileLocalCart([saved], [], 'PKR')).toEqual({ items: [], changed: true });
    expect(reconcileLocalCart([saved], [{ ...dish, is_archived: true }], 'PKR').items).toEqual([]);
  });
  it('does not warn for an unchanged menu or numeric/string-equivalent IDs', () => {
    const item = { ...dish, id: 42 };
    const cart = { ...saved, ...item, id: '42', currency: 'PKR' };
    expect(reconcileLocalCart([cart], [item], 'PKR').changed).toBe(false);
  });

  const portion: NonNullable<MenuItem['order_options']>[number] = {
    id: 'portion', name: 'Portion', kind: 'size', required: true, min_select: 1, max_select: 1, is_available: true,
    choices: [{ id: 'family', name: 'Family', is_available: true, price_override: 900 }],
  };
  it('removes only the old lines that now need a required portion', () => {
    const current = { ...dish, order_options: [portion] };
    const item = { ...saved, name: dish.name, price: dish.price, poster_path: dish.poster_path };
    const other = { ...dish, id: 'other' };
    expect(reconcileLocalCart([item, { ...saved, id: 'other' }], [current, other], 'PKR')).toMatchObject({
      changed: true, items: [{ id: 'other', quantity: 2 }],
    });
    expect(reconcileLocalCart([{ ...item, optionSelections: { portion: [] } }], [current], 'PKR').items).toEqual([]);
  });

  it('keeps quantities for a valid portion and for a plain item with only optional extras', () => {
    const optional: NonNullable<MenuItem['order_options']>[number] = {
      id: 'extras', name: 'Extras', kind: 'modifier', required: false, min_select: 0, max_select: 1,
      is_available: true, choices: [{ id: 'cheese', name: 'Cheese', is_available: true, price_adjustment: 80 }],
    };
    expect(reconcileLocalCart([{ ...saved, optionSelections: { portion: ['family'] } }],
      [{ ...dish, order_options: [portion] }], 'PKR').items).toMatchObject([
        { id: 'dish', name: 'Fresh name · Family', price: 900, quantity: 2 },
      ]);
    expect(reconcileLocalCart([saved], [{ ...dish, order_options: [optional] }], 'PKR').items)
      .toMatchObject([{ id: 'dish', price: 550, quantity: 2 }]);
  });

  it('rejects malformed persisted quantities and invalid current prices', () => {
    for (const quantity of [NaN, Infinity, 0, -1, 0.5]) {
      expect(reconcileLocalCart([{ ...saved, quantity }], [dish], 'PKR').items).toEqual([]);
    }
    expect(reconcileLocalCart([saved], [{ ...dish, price: NaN }], 'PKR').items).toEqual([]);
  });
  it('never carries a dish into a different restaurant menu', () => {
    expect(reconcileLocalCart([saved], [{ ...dish, id: 'another-dish' }], 'PKR').items).toEqual([]);
  });
  it('replaces only the matching loose quantities when a customer chooses a bundle upgrade', () => {
    const bundle: MenuItem = { id: 'bundle:meal', category_id: '', name: 'Biryani & Cooler', price: 890, description: '',
      poster_path: null, glb_path: null, usdz_path: null,
      offer: { original: 1040, title: 'Save Rs 150', contents: [
        { id: 'biryani', name: 'Chicken Biryani', quantity: 1 },
        { id: 'cooler', name: 'Mint Lemonade', quantity: 1 },
      ] } };
    const cart: CartItem[] = [
      { id: 'biryani', name: 'Chicken Biryani', price: 720, currency: 'PKR', poster_path: null, quantity: 2 },
      { id: 'cooler', name: 'Mint Lemonade', price: 320, currency: 'PKR', poster_path: null, quantity: 1 },
      { id: 'kheer', name: 'Kheer', price: 280, currency: 'PKR', poster_path: null, quantity: 1 },
    ];
    const result = applyBundleUpgrade(cart, bundle, 'PKR');
    expect(result).toMatchObject([
      { id: 'biryani', quantity: 1 },
      { id: 'kheer', quantity: 1 },
      { id: 'bundle:meal', quantity: 1, price: 890 },
    ]);
    expect(calculateCartTotals(result ?? [])).toEqual({ totalCount: 3, totalAmount: 1890 });
  });
  it('keeps a preparation note when refreshing the existing selection', () => {
    const result = reconcileLocalCart([{ ...saved, preparationNote: 'No chilli' }], [dish], 'PKR');
    expect(result.items[0].preparationNote).toBe('No chilli');
  });
  it('does not replace a dish that has a preparation note', () => {
    const bundle: MenuItem = { ...dish, id: 'bundle:meal', name: 'Meal combo', price: 340,
      offer: { title: 'Combo', original: 550, contents: [{ id: 'dish', name: 'Dish', quantity: 1 }] } };
    const current = [{ ...saved, preparationNote: 'No chilli' }];
    expect(applyBundleUpgrade(current, bundle, 'PKR')).toBeNull();
    expect(current[0]).toMatchObject({ preparationNote: 'No chilli', quantity: 2 });
    expect(applyBundleUpgrade([{ ...saved, preparationNote: '  ' }], bundle, 'PKR')).not.toBeNull();
  });
  it('preserves a noted row when replacing a separate plain row with the same dish key', () => {
    const bundle: MenuItem = { ...dish, id: 'bundle:meal', name: 'Meal combo', price: 340,
      offer: { title: 'Combo', original: 550, contents: [{ id: 'dish', name: 'Dish', quantity: 1 }] } };
    const plain = { ...saved, lineKey: 'dish', quantity: 1 };
    const noted = { ...plain, preparationNote: 'No chilli' };
    expect(applyBundleUpgrade([noted, plain], bundle, 'PKR')).toMatchObject([
      noted, { id: 'bundle:meal', quantity: 1 },
    ]);
  });
  it('does not offer a bundle replacement when none of its dishes are selected', () => {
    const bundle: MenuItem = { id: 'bundle:meal', category_id: '', name: 'Biryani & Cooler', price: 890, description: '',
      poster_path: null, glb_path: null, usdz_path: null,
      offer: { original: 1040, title: 'Save Rs 150', contents: [{ id: 'biryani', name: 'Chicken Biryani', quantity: 1 }] } };
    expect(applyBundleUpgrade([saved], bundle, 'PKR')).toBeNull();
  });
  it('requires every bundle component before replacing a selection', () => {
    const bundle: MenuItem = { id: 'bundle:meal', category_id: '', name: 'Biryani & Cooler', price: 890, description: '',
      poster_path: null, glb_path: null, usdz_path: null,
      offer: { original: 1040, title: 'Save Rs 150', contents: [
        { id: 'biryani', name: 'Chicken Biryani', quantity: 1 },
        { id: 'cooler', name: 'Mint Lemonade', quantity: 1 },
      ] } };
    expect(applyBundleUpgrade([{ ...saved, id: 'biryani' }], bundle, 'PKR')).toBeNull();
  });
});

describe('persisted cart hydration', () => {
  const key = 'zaqoota_local_cart_demo';
  let storage: Map<string, string>;

  beforeEach(() => {
    storage = new Map();
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', {
      getItem: (name: string) => storage.get(name) ?? null,
      setItem: (name: string, value: string) => { storage.set(name, value); },
      removeItem: (name: string) => { storage.delete(name); },
    });
  });

  afterEach(() => { vi.unstubAllGlobals(); });

  it('round-trips legacy minimal rows and current option and offer snapshots', () => {
    const rows = [
      { ...saved, id: 42, price: 0, poster_path: null },
      { ...saved, sourceId: 'dish', lineKey: 'dish::portion:family',
        optionSelections: { portion: ['family'], extras: [] },
        selectedOptions: [{ group_id: 'portion', group_name: 'Portion', choice_id: 'family',
          choice_name: 'Family', price_override: 900, price_adjustment: 0 }],
        offer: { title: 'Deal', original: 900, kind: 'fixed' as const, amount: 100 } },
      { ...saved, id: 'bundle:test', offer: { title: 'Bundle', original: 550,
        contents: [{ name: 'Legacy bundle part', quantity: 2 }] } },
    ];
    saveLocalCart('demo', rows);
    expect(getLocalCart('demo')).toEqual(rows);
    expect(getLocalCart('other')).toEqual([]);
  });

  it('drops malformed records independently, then reconciles the remaining snapshots', () => {
    const patches = [
      { quantity: 0 }, { quantity: -1 }, { quantity: 1.5 }, { quantity: '2' },
      { quantity: Number.MAX_SAFE_INTEGER + 1 }, { quantity: Infinity },
      { quantity: Number.MAX_SAFE_INTEGER },
      { id: {} }, { id: '' }, { id: [] }, { sourceId: false }, { lineKey: [] },
      { name: null }, { price: '450' }, { price: -5 }, { price: NaN }, { currency: 77 }, { poster_path: {} },
      { optionSelections: [] }, { optionSelections: { portion: 'family' } },
      { optionSelections: { portion: [7] } }, { optionSelections: { portion: ['family', 'family'] } },
      { selectedOptions: [{ group_id: 'portion' }] }, { offer: { contents: 'not an array', title: '', original: 550 } },
      { offer: { title: 'Bundle', original: 450, contents: [{ name: 'Part', quantity: 0 }] } },
      { preparationNote: [] },
    ];
    storage.set(key, JSON.stringify([null, [], ...patches.map(patch => ({ ...saved, ...patch })), saved]));
    const rows = getLocalCart('demo');
    expect(rows).toEqual([saved]);
    expect(reconcileLocalCart(rows, [dish], 'PKR').items).toMatchObject([{ id: 'dish', quantity: 2, price: 550 }]);
  });

  it('keeps two table carts and a legacy restaurant draft separate, even when the second is cleared', () => {
    storage.set(key, JSON.stringify([saved]));
    const tableOne = { ...saved, quantity: 1 };
    const tableTwo = { ...saved, quantity: 3 };
    expect(getLocalCart('demo', '2')).toEqual([]);
    saveLocalCart('demo', [tableOne], '1');
    saveLocalCart('demo', [tableTwo], '2');
    expect(getLocalCart('demo', '1')).toEqual([tableOne]);
    expect(getLocalCart('demo', ' 2 ')).toEqual([tableTwo]);
    expect(getLocalCart('other', '2')).toEqual([]);
    expect(localCartScope('a:b', 'c')).not.toBe(localCartScope('a', 'b:c'));
    clearLocalCart('demo', '2');
    expect(getLocalCart('demo', '2')).toEqual([]);
    expect(getLocalCart('demo', '1')).toEqual([tableOne]);
    expect(getLocalCart('demo')).toEqual([saved]);
    expect(storage.get(key)).toBe(JSON.stringify([saved]));
  });

  it('handles bad JSON, non-array data and unavailable storage without throwing', () => {
    for (const malformed of ['[', '{}', 'null']) {
      storage.set(key, malformed);
      expect(getLocalCart('demo')).toEqual([]);
    }
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('Storage disabled'); } });
    expect(getLocalCart('demo')).toEqual([]);
  });

  it('drops a row that would make the saved aggregate unrepresentable without dropping later valid rows', () => {
    const zero = { ...saved, quantity: Number.MAX_SAFE_INTEGER - 1, price: 0 };
    storage.set(key, JSON.stringify([zero, saved, { ...saved, quantity: 1 }]));
    const allowed = getLocalCart('demo');
    expect(allowed).toEqual([zero, { ...saved, quantity: 1 }]);
    expect(reconcileLocalCart(allowed, [dish], 'PKR')).toMatchObject({
      changed: true, items: [{ quantity: 1, price: 550 }],
    });
  });
});


describe('acknowledged table order quantities', () => {
  it('removes only accepted quantities and leaves separate configurations and new items alone', () => {
    const accepted: CartItem = {...saved, quantity: 2, optionSelections: { extras: ['lemon', 'ice'] }};
    const addedToSame = {...accepted, quantity: 3, price: 510, optionSelections: { extras: ['ice', 'lemon'] }};
    const differentlyPrepared = {...accepted, preparationNote: 'No chilli'};
    const otherChoice = {...accepted, optionSelections: { extras: ['ice'] }};
    const newItem = {...saved, id: 'rice'};
    expect(removeAcknowledgedCartItems([addedToSame, differentlyPrepared, otherChoice, newItem],[accepted])).toEqual([
      {...addedToSame, quantity: 1}, differentlyPrepared, otherChoice, newItem,
    ]);
  });

  it('does not remove re-added quantities once the original was removed from the draft', () => {
    const submitted = [saved];
    const reduced = remainingSubmittedCartItems([{...saved, quantity: 1}], submitted);
    const increased = [{...saved, quantity: 3}];
    expect(remainingSubmittedCartItems(increased, reduced)).toEqual(reduced);
    expect(removeAcknowledgedCartItems(increased, reduced)).toEqual([{...saved, quantity: 2}]);
    const removed = remainingSubmittedCartItems([], submitted);
    expect(removeAcknowledgedCartItems(increased, remainingSubmittedCartItems(increased, removed))).toBe(increased);
  });
});
