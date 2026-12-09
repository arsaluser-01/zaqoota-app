import { ruleLimit, type RecommendationRule } from './recommendations';

export type TopDishCandidate = {
  id: string | number;
  restaurant_id: string;
  name: string;
  name_ur?: string | null;
  is_available: boolean;
  is_archived?: boolean;
};

export function isTopDishRule(rule: RecommendationRule): boolean {
  return rule.from === null && !rule.excluded && rule.to.kind === 'dish' && Boolean(rule.to.id);
}

export function advancedRecommendationRules(rules: readonly RecommendationRule[]) {
  return rules.flatMap((rule, index) => isTopDishRule(rule) ? [] : [{ rule, index }]);
}

export function orderedTopDishRules(rules: readonly RecommendationRule[]) {
  return rules
    .map((rule, index) => ({ rule, index }))
    .filter(({ rule }) => isTopDishRule(rule))
    .sort((a, b) => a.rule.priority - b.rule.priority || a.index - b.index);
}

export function topDishSearch(restaurantId: string, menu: readonly TopDishCandidate[], rules: readonly RecommendationRule[], query: string) {
  const selected = new Set(rules.filter(isTopDishRule).map(rule => rule.to.id));
  const search = query.normalize('NFKC').trim().toLowerCase();
  return menu.filter(item => item.restaurant_id === restaurantId && item.is_available && !item.is_archived &&
    !selected.has(String(item.id)) && (
      !search || [item.name, item.name_ur ?? ''].some(name => name.normalize('NFKC').toLowerCase().includes(search))
    ));
}

export function addTopDish(restaurantId: string, menu: readonly TopDishCandidate[], rules: RecommendationRule[], dishId: string): RecommendationRule[] {
  if (rules.length >= ruleLimit || rules.some(rule => isTopDishRule(rule) && rule.to.id === dishId)) return rules;
  const dish = menu.find(item => String(item.id) === dishId);
  if (!dish || dish.restaurant_id !== restaurantId || !dish.is_available || dish.is_archived) return rules;
  return [...rules, { from: null, to: { kind: 'dish', id: dishId }, priority: 100 }];
}

export function removeTopDish(rules: readonly RecommendationRule[], dishId: string): RecommendationRule[] {
  return rules.filter(rule => !isTopDishRule(rule) || rule.to.id !== dishId);
}

export function moveTopDish(rules: RecommendationRule[], dishId: string, direction: -1 | 1): RecommendationRule[] {
  const ordered = orderedTopDishRules(rules);
  const position = ordered.findIndex(({ rule }) => rule.to.id === dishId);
  if (position < 0 || !ordered[position + direction]) return rules;
  const [current, adjacent] = [ordered[position], ordered[position + direction]];
  const next = [...rules];
  // Move only the curated dishes across their existing ranked slots. Advanced
  // rules, including category fallbacks, stay in their original slots.
  next[current.index] = { ...adjacent.rule, priority: current.rule.priority };
  next[adjacent.index] = { ...current.rule, priority: adjacent.rule.priority };
  return next;
}
