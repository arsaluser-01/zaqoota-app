import { describe, expect, it } from 'vitest';
import { bundleComponentName, offerSavings, quoteOfferComponents, bundleCartItem, estimateOfferPrice, pricedDishes, snapshotDelay, type OfferSnapshot } from './offers';
import { calculateCartTotals, reconcileLocalCart } from './cart';
import type { MenuItem } from '../types/menu';
import type { CartItem } from '../types/cart';

const dish: MenuItem = { id: 'dish', category_id: 'menu', name: 'Burger', price: 100,
  description: '', poster_path: null, glb_path: null, usdz_path: null };
const snapshot: OfferSnapshot = {
  as_of: '2026-11-26T10:00:00Z', refresh_at: '2026-11-26T10:05:00Z',
  discounts: [{ id: 'discount', dish_id: 'dish', title: 'Lunch', kind: 'fixed', amount: 20, original: 100, price: 80 }],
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

  it('applies a fixed discount once to the selected size and keeps modifiers at their stated price', () => {
    const sizedDish: MenuItem = { ...dish, price: 80, offer: { title: 'Lunch', original: 100, kind: 'fixed', amount: 20 },
      order_options: [{ id: 'size', name: 'Portion', kind: 'size', required: true, min_select: 1, max_select: 1, is_available: true,
        choices: [{ id: 'large', name: 'Large', is_available: true, price_override: 160 }] },
      { id: 'extra', name: 'Extras', kind: 'modifier', required: false, min_select: 0, max_select: 1, is_available: true,
        choices: [{ id: 'cheese', name: 'Cheese', is_available: true, price_adjustment: 15 }] }] };
    const savedLine: CartItem = { id: 'dish', sourceId: 'dish', name: 'Burger', price: 80, currency: 'PKR', poster_path: null,
      quantity: 1, optionSelections: { size: ['large'], extra: ['cheese'] } };
    const result = reconcileLocalCart([savedLine], [sizedDish], 'PKR');
    expect(result.items[0]).toMatchObject({ price: 155, offer: { original: 175, kind: 'fixed', amount: 20 } });
  });
});

it('calculates the bundle baseline and percentage from dish prices and quantities', () => {
  const components = [{ id: 'rice', quantity: 1 }, { id: 'drink', quantity: 2 }];
  const dishes = [{ id: 'rice', name: 'Biryani', price: 720, is_available: true }, { id: 'drink', name: 'Lemonade', price: 150, is_available: true }];
  expect(quoteOfferComponents(components, dishes)).toMatchObject({regular: 102000, separate: 102000, missing: false});
  const quoted = quoteOfferComponents(components, dishes, [{id:'discount',dish_id:'drink',title:'Deal',original:150,price:125}]);
  expect(quoted).toMatchObject({regular: 102000, separate: 97000});
  expect(offerSavings(quoted.separate, 89000)).toEqual({minor:8000, percent:8.2});
  expect(offerSavings(87000,89000)).toBeNull();
  expect(offerSavings(87000,87000)).toBeNull();
});

it('quotes the selected fixed size and blocks a no-longer-available choice', () => {
  const size = { id:'portion', name:'Portion', kind:'size' as const, required:true, min_select:1, max_select:1, is_available:true, choices:[
    { id:'half', name:'Half bottle', is_available:true, price_override:150 },
    { id:'full', name:'Full bottle', is_available:true, price_override:220 },
    { id:'unavailable', name:'Unavailable', is_available:false, price_override:260 },
  ] };
  const drink = {id:'mint',name:'Mint Lemonade',price:150,order_options:[size]};
  const full = {id:'mint',quantity:2,size_choice_id:'full'};
  expect(bundleComponentName(drink, full)).toBe('Mint Lemonade (Full bottle)');
  expect(quoteOfferComponents([full],[drink],[
    {id:'discount',dish_id:'mint',title:'Tea time',kind:'fixed',amount:20,original:150,price:130}
  ],true)).toMatchObject({regular:44000,separate:40000,missingSizes:[]});
  for(const size_choice_id of [undefined,'unavailable']){
    expect(quoteOfferComponents([{...full,size_choice_id}],[drink],[],true).missingSizes).toEqual(['Mint Lemonade']);
  }
});
