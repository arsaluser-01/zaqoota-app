import { describe, expect, it } from 'vitest';
import { parseStructuredMenu, structuredMenuTemplate } from './structuredMenuImport';

describe('structured menu import', () => {
  it('maps reviewed English and Urdu categories, dishes, variants, and extras into the existing menu schema', () => {
    const [dish] = parseStructuredMenu(structuredMenuTemplate);
    expect(dish).toMatchObject({ category: 'Drinks', category_ur: 'مشروبات', name: 'Mineral Water', name_ur: 'منرل واٹر', price: 80, currency: 'PKR' });
    expect(dish.order_options).toHaveLength(2);
    expect(dish.order_options[0]).toMatchObject({ kind: 'size', required: true, max_select: 1 });
    expect(dish.order_options[0].choices[1]).toMatchObject({ name: '1.5 L', price_override: 160 });
    expect(dish.order_options[1]).toMatchObject({ kind: 'modifier', required: false, max_select: 2 });
    expect(dish.order_options[1].choices[1]).toMatchObject({ name: 'Lemon', price_adjustment: 20 });
  });

  it('rejects duplicate dishes, unknown currency, invalid prices, and more than one size group', () => {
    const duplicate = structuredMenuTemplate.categories[0];
    expect(() => parseStructuredMenu({ version: 1, categories: [{ ...duplicate, dishes: [...duplicate.dishes, duplicate.dishes[0]] }] })).toThrow('Duplicate dish');
    expect(() => parseStructuredMenu({ version: 1, categories: [{ ...duplicate, dishes: [{ ...duplicate.dishes[0], currency: 'USD' }] }] })).toThrow('currency must be PKR');
    expect(() => parseStructuredMenu({ version: 1, categories: [{ ...duplicate, dishes: [{ ...duplicate.dishes[0], price: -1 }] }] })).toThrow('non-negative PKR amount');
    expect(() => parseStructuredMenu({ version: 1, categories: [{ ...duplicate, dishes: [{ ...duplicate.dishes[0], variants: [...duplicate.dishes[0].variants, duplicate.dishes[0].variants[0]] }] }] })).toThrow('one size group');
  });
});

describe('structured import PKR precision', () => {
  it('preserves valid two-decimal prices for the dish, variants and add-ons', () => {
    const menu = structuredClone(structuredMenuTemplate);
    const dish = menu.categories[0].dishes[0];
    dish.price = 19.99;
    dish.variants[0].choices[0].price = 1.13;
    dish.modifiers[0].choices[0].price_adjustment = 1.14;
    const [row] = parseStructuredMenu(menu);
    expect(row.price).toBe(19.99);
    expect(row.order_options[0].choices[0].price_override).toBe(1.13);
    expect(row.order_options[1].choices[0].price_adjustment).toBe(1.14);
  });

  it.each([19.999, -0.01, 10000000.01, NaN, Infinity])('rejects out-of-range or over-precise prices: %s', price => {
    const menu = structuredClone(structuredMenuTemplate);
    menu.categories[0].dishes[0].price = price;
    expect(() => parseStructuredMenu(menu)).toThrow('non-negative PKR amount');
  });
});
