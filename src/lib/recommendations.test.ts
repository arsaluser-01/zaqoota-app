import { describe, expect, it } from 'vitest';
import { previewRecommendationPlan, recommend, type RecommendationPlan, type Target } from './recommendations';
import { calculateCartTotals, reconcileLocalCart } from './cart';
import type { MenuItem } from '../types/menu';

const menuItem = (id: string, category: string, name: string, price: number): MenuItem => ({
  id, category_id: category, name, price, description: '', poster_path: null, glb_path: null, usdz_path: null,
});
const items = [
  menuItem('burger', 'mains', 'Burger', 150),
  menuItem('fries', 'sides', 'Fries', 60),
  menuItem('water', 'drinks', 'Water', 40),
  menuItem('cake', 'desserts', 'Cake', 120),
  menuItem('special', 'misc', 'House special', 180),
];
const categories = [
  { id: 'mains', name: 'Burgers' }, { id: 'sides', name: 'Sides' },
  { id: 'drinks', name: 'Drinks' }, { id: 'desserts', name: 'Desserts' },
];
const target = (id: string): Target => ({ kind: 'dish', id });
const plain: RecommendationPlan = { links: [], featured: [] };
const input = { plan: plain, items, categories, anchorIds: ['burger'], cart: [] };
const ids = (result: ReturnType<typeof recommend>) => result.map(row => row.kind === 'dish' ? row.item.id : row.quote.id);

describe('smart recommendations', () => {
  it('shows no recommendations when disabled or anchored to a deleted dish', () => {
    expect(recommend({ ...input, plan: null })).toEqual([]);
    expect(recommend({ ...input, anchorIds: ['deleted'] })).toEqual([]);
    expect(previewRecommendationPlan({ enabled: false, rules: [] }, items)).toBeNull();
  });

  it('honors owner priority ahead of eligible upgrades, category matches and featured fallback', () => {
    const plan = previewRecommendationPlan({ enabled: true, rules: [
      { from: target('burger'), to: target('cake'), priority: 9 },
      { from: { kind: 'category', id: 'mains' }, to: target('water'), priority: 2 },
      { from: null, to: target('special'), priority: 1 },
    ] }, items);
    const quote = { id: 'lunch', name: 'Lunch bundle', price: 180, savings: 30, componentIds: ['burger', 'fries'] };
    expect(ids(recommend({ ...input, plan, upgrades: [quote] }))).toEqual(['water', 'cake', 'lunch']);
    expect(ids(recommend({ ...input, plan: { ...plain, featured: [target('special')] } }))).toEqual(['fries', 'water', 'cake']);
    expect(ids(recommend({ ...input, anchorIds: ['cake'], cart: [{ id: 'water', quantity: 1 }],
      plan: { ...plain, featured: [target('special')] } }))).toEqual(['special']);
  });

  it('filters unavailable, archived, missing, duplicate, cart and owner-excluded dishes', () => {
    const menu = [...items, { ...items[1], id: 'duplicate' }, { ...items[4], id: 'archived', is_archived: true }];
    menu[2] = { ...menu[2], is_available: false };
    const plan = previewRecommendationPlan({ enabled: true, rules: [
      { from: null, to: target('deleted'), priority: 1 },
      { from: null, to: target('archived'), priority: 2 },
      { from: null, to: target('cake'), priority: 3, excluded: true },
    ] }, menu);
    expect(ids(recommend({ ...input, items: menu, plan }))).toEqual(['fries']);
    expect(recommend({ ...input, items: menu, plan, cart: [{ id: 'fries', quantity: 1 }] })).toEqual([]);
  });

  it('rejects quotes with no genuine savings, missing components or a bundle already in the cart', () => {
    const quote = { id: 'lunch', name: 'Lunch bundle', price: 180, savings: 30, componentIds: ['burger', 'fries'] };
    expect(ids(recommend({ ...input, upgrades: [
      { ...quote, id: 'no-saving', savings: 0 },
      { ...quote, id: 'bad-components', componentIds: ['burger', 'foreign'] },
      quote,
    ], cart: [{ id: 'bundle:lunch', quantity: 1 }] }))).toEqual(['fries', 'water', 'cake']);
  });

  it('offers a replace-cart bundle only when all loose contents are present and unmodified', () => {
    const quote = { id: 'lunch', name: 'Lunch bundle', price: 180, savings: 30,
      componentIds: ['burger', 'fries'], contents: [
        { id: 'burger', name: 'Burger', quantity: 1 }, { id: 'fries', name: 'Fries', quantity: 2 },
      ] };
    const replace = { ...input, anchorIds: ['burger', 'fries'], upgrades: [quote], upgradeMode: 'replace' as const };

    expect(ids(recommend({ ...replace, cart: [{ id: 'burger', quantity: 1 }, { id: 'fries', quantity: 1 }] })))
      .not.toContain('lunch');
    expect(ids(recommend({ ...replace, cart: [{ id: 'burger', quantity: 1 }, { id: 'fries', quantity: 2 }] })))
      .toContain('lunch');
    expect(ids(recommend({ ...replace, cart: [
      { id: 'burger', quantity: 1, optionSelections: { extras: ['cheese'] } }, { id: 'fries', quantity: 2 },
    ] }))).not.toContain('lunch');
    expect(ids(recommend({ ...input, upgrades: [quote] }))).toContain('lunch');
  });

  it('does not suggest replacing a dish with a preparation note', () => {
    const quote = { id: 'lunch', name: 'Lunch bundle', price: 180, savings: 30, componentIds: ['burger', 'fries'] };
    const settings = { ...input, upgradeMode: 'replace' as const, upgrades: [quote] };
    const cart = [{ id: 'burger', quantity: 1, preparationNote: 'No pickles' }, { id: 'fries', quantity: 1 }];
    expect(ids(recommend({ ...settings, cart }))).not.toContain('lunch');
    expect(ids(recommend({ ...settings, upgradeMode: 'add', cart }))).toContain('lunch');
  });
  it('passes an ordinary dish and current price through existing cart reconciliation', () => {
    const chosen = recommend(input)[0];
    if (chosen.kind !== 'dish') throw new Error('Expected a dish');
    const line = { ...chosen.item, quantity: 2, currency: 'PKR' };
    const updated = reconcileLocalCart([line], [{ ...chosen.item, price: 65 }], 'PKR');
    expect(updated.changed).toBe(true);
    expect(calculateCartTotals(updated.items)).toEqual({ totalCount: 2, totalAmount: 130 });
  });
});
