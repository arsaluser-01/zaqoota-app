import { describe, expect, it } from 'vitest';
import { ruleLimit, type RecommendationRule } from './recommendations';
import { addTopDish, advancedRecommendationRules, moveTopDish, orderedTopDishRules, removeTopDish, topDishSearch, type TopDishCandidate } from './ownerTopDishes';

const r = 'restaurant-A';
const dish = (id: string | number, name = String(id), values: Partial<TopDishCandidate> = {}): TopDishCandidate =>
  ({ id, restaurant_id: r, name, is_available: true, ...values });
const fallback = (id: string, priority = 100): RecommendationRule =>
  ({ from: null, to: { kind: 'dish', id }, priority });
const menu = [
  dish(1, 'Chicken Tikka', { name_ur: 'چکن تکہ' }),
  dish('tea', 'Tea', { name_ur: 'چائے' }),
  dish('foreign', 'Chicken', { restaurant_id: 'restaurant-B' }),
  dish('hidden', 'Chicken', { is_available: false }),
  dish('archived', 'Chicken', { is_archived: true }),
];

describe('restaurant-curated Top Dishes', () => {
  it('searches English and Urdu names against only the active restaurant’s available existing items', () => {
    expect(topDishSearch(r, menu, [], '  ＣＨＩＣＫＥＮ ')).toEqual([menu[0]]);
    expect(topDishSearch(r, menu, [], 'تکہ')).toEqual([menu[0]]);
    expect(topDishSearch(r, menu, [fallback('1')], '')).toEqual([menu[1]]);
  });

  it('adds a draft association once with canonical ID and never adds archived, unavailable, foreign or missing dishes', () => {
    const initial: RecommendationRule[] = [];
    for (const id of ['hidden', 'archived', 'foreign', 'missing']) {
      expect(addTopDish(r, menu, initial, id)).toBe(initial);
    }
    const selected = addTopDish(r, menu, initial, '1');
    expect(selected).toEqual([fallback('1')]);
    expect(addTopDish(r, menu, selected, '1')).toBe(selected);
    expect(initial).toEqual([]);
  });

  it('enforces the existing combined recommendation-rule limit', () => {
    const full = Array.from({ length: ruleLimit }, (_, i) => fallback('old-' + i));
    expect(addTopDish(r, menu, full, '1')).toBe(full);
    expect(addTopDish(r, menu, full.slice(1), '1')).toHaveLength(ruleLimit);
  });

  it('enumerates advanced rules in their own list while retaining the source indices for edits', () => {
    const advanced: RecommendationRule = { from: { kind: 'dish', id: '1' }, to: { kind: 'dish', id: 'tea' }, priority: 4 };
    const excluded: RecommendationRule = { ...fallback('tea'), excluded: true };
    const original = [fallback('1'), advanced, fallback('tea'), excluded];
    expect(advancedRecommendationRules(original)).toEqual([{ rule: advanced, index: 1 }, { rule: excluded, index: 3 }]);
    expect(advancedRecommendationRules(removeTopDish(original, '1'))).toEqual([{ rule: advanced, index: 0 }, { rule: excluded, index: 2 }]);
  });

  it('removes only the curated association and preserves all other rules and dish records', () => {
    const exclusion = { ...fallback('1'), excluded: true };
    const pairing = { ...fallback('1'), from: { kind: 'dish' as const, id: 'tea' } };
    const category = { ...fallback('category'), to: { kind: 'category' as const, id: 'category' } };
    const rules = [fallback('1'), exclusion, pairing, category, fallback('archived')];
    expect(removeTopDish(rules, '1')).toEqual([exclusion, pairing, category, fallback('archived')]);
    expect(orderedTopDishRules(rules).map(({ rule }) => rule.to.id)).toEqual(['1', 'archived']);
    expect(menu[0].id).toBe(1);
    expect(rules).toHaveLength(5);
  });

  it('reorders only curated positions while preserving priority slots, including ties', () => {
    const category = { ...fallback('category', 5), to: { kind: 'category' as const, id: 'category' } };
    const rules = [fallback('tea', 50), category, fallback('1', 10), fallback('third', 50)];
    const moved = moveTopDish(rules, 'tea', -1);
    expect(orderedTopDishRules(moved).map(({ rule }) => rule.to.id)).toEqual(['tea', '1', 'third']);
    expect(moved[1]).toBe(category);
    const tied = moveTopDish(moved, 'third', -1);
    expect(orderedTopDishRules(tied).map(({ rule }) => rule.to.id)).toEqual(['tea', 'third', '1']);
    expect(moveTopDish(tied, 'tea', -1)).toBe(tied);
    expect(moveTopDish(tied, 'missing', 1)).toBe(tied);
  });
});
