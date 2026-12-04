import { describe, expect, it } from 'vitest';
import { optionSelectionKey, resolveDishOptionPrice, validateDishOptionGroups } from './dishOptions';
import type { DishOptionGroup } from '../types/menu';

const groups: DishOptionGroup[] = [
  { id: 'size', name: 'Bottle size', kind: 'size', required: true, min_select: 1, max_select: 1, is_available: true,
    choices: [
      { id: 'small', name: '500 ml', is_available: true, price_override: 80 },
      { id: 'large', name: '1.5 L', is_available: true, price_override: 160 },
    ] },
  { id: 'extras', name: 'Extras', kind: 'modifier', required: false, min_select: 0, max_select: 2, is_available: true,
    choices: [
      { id: 'ice', name: 'Extra ice', is_available: true, price_adjustment: 0 },
      { id: 'lemon', name: 'Lemon', is_available: true, price_adjustment: 20 },
    ] },
];

describe('dish option configuration and pricing', () => {
  it('validates size and optional modifier groups', () => {
    expect(validateDishOptionGroups(groups)).toEqual([]);
    expect(validateDishOptionGroups([{ ...groups[0], required: false, min_select: 0 }])).toContain('Bottle size must require exactly one size.');
  });

  it('accepts exact two-decimal option prices and rejects invalid precision or range', () => {
    const withPrices = (size: number, addon: number): DishOptionGroup[] => [
      { ...groups[0], choices: [{ ...groups[0].choices[0], price_override: size }] },
      { ...groups[1], choices: groups[1].choices.map(choice => ({ ...choice, price_adjustment: addon })) },
    ];
    const priced = withPrices(1.13, 0.29);
    expect(validateDishOptionGroups(priced)).toEqual([]);
    expect(resolveDishOptionPrice(1, priced, { size: ['small'], extras: ['lemon'] }))
      .toMatchObject({ unitPrice: 1.42, originalUnitPrice: 1.42 });
    expect(validateDishOptionGroups(withPrices(10000000, 0))).toEqual([]);
    for (const value of [0.291, -0.01, 10000000.01, Infinity, NaN]) {
      expect(validateDishOptionGroups(withPrices(value, value))).toEqual([
        '500 ml needs a valid price.', 'Extra ice needs a valid add-on price.', 'Lemon needs a valid add-on price.',
      ]);
    }
  });

  it('matches PostgreSQL half-up discount rounding before summing exact-cent extras', () => {
    expect(resolveDishOptionPrice(1.34, [], {}, { kind: 'percent', amount: 25 }).unitPrice).toBe(1.01);
    expect(resolveDishOptionPrice(1.34, [], {}, { kind: 'fixed', amount: 0.29 }).unitPrice).toBe(1.05);
    const priced = [
      { ...groups[0], choices: [{ ...groups[0].choices[0], price_override: 1.34 }] },
      { ...groups[1], choices: groups[1].choices.map(choice => ({ ...choice, price_adjustment: 0.29 })) },
    ];
    expect(resolveDishOptionPrice(1, priced, { size: ['small'], extras: ['lemon'] }, { kind: 'percent', amount: 25 }))
      .toMatchObject({ unitPrice: 1.30, originalUnitPrice: 1.63 });
    expect(resolveDishOptionPrice(9999999999.99, [], {}, { kind: 'percent', amount: 0.01 }).unitPrice)
      .toBe(9998999999.99);
  });

  it('prices a selected size and extras, then applies the current base discount factor', () => {
    expect(resolveDishOptionPrice(100, groups, { size: ['large'], extras: ['lemon'] }, 0.9)).toEqual({
      unitPrice: 164,
      originalUnitPrice: 180,
      selectedOptions: [
        { group_id: 'size', group_name: 'Bottle size', choice_id: 'large', choice_name: '1.5 L', price_override: 160, price_adjustment: 0 },
        { group_id: 'extras', group_name: 'Extras', choice_id: 'lemon', choice_name: 'Lemon', price_override: undefined, price_adjustment: 20 },
      ],
    });
  });

  it('applies a fixed discount once to the selected size, leaving priced extras undiscounted', () => {
    expect(resolveDishOptionPrice(80, groups, { size: ['large'], extras: ['lemon'] }, { kind: 'fixed', amount: 20 }))
      .toMatchObject({ unitPrice: 160, originalUnitPrice: 180 });
  });

  it('does not apply an offer twice when the dish has modifiers without sizes', () => {
    expect(resolveDishOptionPrice(100, [groups[1]], {}, { kind: 'fixed', amount: 20 }).unitPrice).toBe(80);
    expect(resolveDishOptionPrice(100, [groups[1]], {}, { kind: 'percent', amount: 20 }).unitPrice).toBe(80);
  });

  it('rejects missing required choices, unavailable choices and injected group IDs', () => {
    expect(() => resolveDishOptionPrice(100, groups, {})).toThrow('Choose Bottle size');
    expect(() => resolveDishOptionPrice(100, groups, { size: ['retired'] })).toThrow('An option is no longer available.');
    expect(() => resolveDishOptionPrice(100, groups, { size: ['small'], foreign: ['x'] })).toThrow('An option is no longer available.');
  });

  it('builds an order-independent selection key', () => {
    expect(optionSelectionKey({ b: ['2', '1'], a: ['x'] })).toBe(optionSelectionKey({ a: ['x'], b: ['1', '2'] }));
  });

  it('rejects multiple size groups and stale choices in a disabled group', () => {
    expect(validateDishOptionGroups([...groups, { ...groups[0], id: 'second-size' }])).toContain('A dish can have one size group.');
    expect(() => resolveDishOptionPrice(100, [{ ...groups[1], is_available: false }], { extras: ['lemon'] })).toThrow('An option is no longer available.');
  });
});
