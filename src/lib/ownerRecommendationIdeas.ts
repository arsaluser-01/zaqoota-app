import type { PopularDish } from './ownerAnalytics';
import { ruleLimit, type RecommendationRule, type Target } from './recommendations';
import type { OwnerMenuItem } from '../types/owner';

type CandidateDish = Pick<OwnerMenuItem, 'id' | 'restaurant_id' | 'category_id' | 'name' | 'is_available' | 'is_archived' | 'price'>;

export function ownerRecommendationIdeas(
  restaurant: string,
  menu: readonly CandidateDish[],
  popularity: readonly PopularDish[],
  rules: readonly RecommendationRule[],
): { id: string; name: string; views: number }[] {
  if (rules.length >= ruleLimit) return [];
  const eligible = new Map(menu
    .filter(dish => dish.restaurant_id === restaurant && dish.is_available && !dish.is_archived &&
      Number.isFinite(dish.price) && dish.price >= 0)
    .map(dish => [String(dish.id), dish]));
  const matches = (dish: CandidateDish, target: Target) =>
    String(target.kind === 'dish' ? dish.id : dish.category_id) === target.id;
  return [...popularity]
    .sort((a, b) => b.views - a.views)
    .flatMap(row => {
      const dish = row.item_id === null ? undefined : eligible.get(row.item_id);
      if (!dish || !Number.isSafeInteger(row.views) || row.views < 1 ||
          rules.some(rule => (rule.excluded || rule.from === null) && matches(dish, rule.to))) return [];
      eligible.delete(String(dish.id));
      return [{ id: String(dish.id), name: dish.name, views: row.views }];
    })
    .slice(0, Math.min(3, ruleLimit - rules.length));
}
