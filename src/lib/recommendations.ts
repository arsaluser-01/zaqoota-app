import type { Category, MenuItem } from '../types/menu';
import { isLooseBundleItem } from './cart';

export type Target = { kind: 'dish' | 'category'; id: string };
export type RecommendationRule = {
  from: Target | null;
  to: Target;
  priority: number;
  excluded?: boolean;
};
export type RecommendationSettings = { enabled: boolean; rules: RecommendationRule[] };
export type RecommendationPlan = {
  links: { from: Target; to: Target }[];
  featured: Target[];
  allowed?: string[] | null;
};
export type EligibleUpgrade = {
  id: string; name: string; price: number; savings: number; componentIds: string[];
  contents?: { id: string; name: string; quantity: number }[];
};
export type Recommendation = { kind: 'dish'; item: MenuItem } | { kind: 'upgrade'; quote: EligibleUpgrade };

export const recommendationLimit = 3;
export const ruleLimit = 40;

export function previewRecommendationPlan(settings: RecommendationSettings, items: MenuItem[]): RecommendationPlan | null {
  if (!settings.enabled) return null;
  const sorted = [...settings.rules].sort((a, b) => a.priority - b.priority);
  const excluded = sorted.filter(rule => rule.excluded).map(rule => rule.to);
  return {
    links: sorted.flatMap(rule => rule.from && !rule.excluded ? [{ from: rule.from, to: rule.to }] : []),
    featured: sorted.flatMap(rule => rule.from || rule.excluded ? [] : [rule.to]),
    allowed: excluded.length ? items.filter(item => !excluded.some(target =>
      String(target.kind === 'dish' ? item.id : item.category_id) === target.id)).map(item => String(item.id)) : null,
  };
}

type CategoryKind = 'main' | 'drink' | 'side' | 'dessert';

function categoryKind(name: string): CategoryKind | null {
  const label = name.normalize('NFKC').toLowerCase();
  if (/\b(coffee|tea|chai|lassi|drinks?|beverages?|juices?|smoothies?|shakes?)\b|مشروبات|چائے|کافی/u.test(label)) return 'drink';
  if (/\b(desserts?|sweets?|ice cream|cakes?|pastr(?:y|ies)|mithai)\b|مٹھائی/u.test(label)) return 'dessert';
  if (/\b(sides?|starters?|appeti[sz]ers?|salads?|add[ -]?ons?|raita|fries)\b|رائتہ/u.test(label)) return 'side';
  if (/\b(mains?|meals?|burgers?|pizzas?|biryani|rice|sandwich(?:es)?|pasta|grill|bbq|wraps?|breakfast|karahi)\b|بریانی|برگر|پیزا/u.test(label)) return 'main';
  return null;
}

const complementary: Record<CategoryKind, CategoryKind[]> = {
  main: ['side', 'drink', 'dessert'],
  drink: ['dessert', 'side'],
  side: ['main', 'drink'],
  dessert: ['drink'],
};

type Inputs = {
  plan: RecommendationPlan | null;
  items: MenuItem[];
  categories: Category[];
  anchorIds: (string | number)[];
  cart: { id: string | number; quantity: number; optionSelections?: Record<string, string[]>; preparationNote?: string }[];
  upgradeMode?: 'add' | 'replace';
  // Supply only eligible, authoritative quotes from the offers pricing engine.
  upgrades?: EligibleUpgrade[];
};

export function recommend({ plan, items, categories, anchorIds, cart, upgrades = [], upgradeMode = 'add' }: Inputs): Recommendation[] {
  if (!plan) return [];
  const current = items.filter(item => item.is_available !== false && !item.is_archived && Number.isFinite(item.price) && item.price >= 0);
  const available = new Map(current.map(item => [String(item.id), item]));
  const allowed = plan.allowed ? new Set(plan.allowed) : null;
  const anchors = anchorIds.map(id => available.get(String(id))).filter((item): item is MenuItem => Boolean(item));
  if (!anchors.length) return [];

  const blocked = new Set([...anchors.map(item => String(item.id)), ...cart.filter(line => line.quantity > 0).map(line => String(line.id))]);
  const names = new Set(
    [...blocked].map(id => available.get(id)?.name.normalize('NFKC').trim().toLowerCase()).filter(Boolean),
  );
  const result: Recommendation[] = [];
  function hasLooseBundleContents(quote: EligibleUpgrade) {
    const required = new Map<string, number>();
    if (quote.contents?.length) {
      for (const part of quote.contents) required.set(part.id, (required.get(part.id) ?? 0) + part.quantity);
    } else {
      for (const id of quote.componentIds) required.set(id, (required.get(id) ?? 0) + 1);
    }
    if (!required.size) return false;
    return [...required].every(([id, quantity]) => {
      const line = cart.find(candidate => String(candidate.id) === id &&
        isLooseBundleItem(candidate));
      return Boolean(line && line.quantity >= quantity);
    });
  }
  function addDish(item: MenuItem) {
    const id = String(item.id);
    const name = item.name.normalize('NFKC').trim().toLowerCase();
    if (!name || blocked.has(id) || names.has(name) || (allowed && !allowed.has(id)) || result.length >= recommendationLimit) return;
    blocked.add(id);
    names.add(name);
    result.push({ kind: 'dish', item });
  }
  function addTarget(target: Target) {
    if (result.length >= recommendationLimit) return;
    if (target.kind === 'category') {
      for (const item of current) if (String(item.category_id) === target.id) addDish(item);
    } else {
      const item = available.get(target.id);
      if (item) addDish(item);
    }
  }

  for (const link of plan.links) {
    if (anchors.some(item => String(link.from.kind === 'dish' ? item.id : item.category_id) === link.from.id)) {
      addTarget(link.to);
    }
  }

  for (const quote of upgrades) {
    if (result.length >= recommendationLimit) break;
    const bundleId = 'bundle:' + quote.id;
    const name = quote.name.normalize('NFKC').trim().toLowerCase();
    if (!name || blocked.has(bundleId) || names.has(name) ||
      !Number.isFinite(quote.price) || quote.price < 0 || !Number.isFinite(quote.savings) || quote.savings <= 0 ||
      !quote.componentIds.some(id => anchors.some(item => String(item.id) === id)) ||
      !quote.componentIds.every(id => available.has(id) && (!allowed || allowed.has(id))) ||
      (upgradeMode === 'replace' && !hasLooseBundleContents(quote))) continue;
    blocked.add(bundleId);
    names.add(name);
    result.push({ kind: 'upgrade', quote });
  }

  const kinds = new Map(categories.map(category => [String(category.id), categoryKind(category.name)]));
  const order = new Set<CategoryKind>();
  for (const anchor of anchors) {
    const kind = kinds.get(String(anchor.category_id));
    if (kind) for (const target of complementary[kind]) order.add(target);
  }
  const anchorCategories = new Set(anchors.map(item => String(item.category_id)));
  for (const kind of order) {
    for (const item of current) {
      const id = String(item.category_id);
      if (kinds.get(id) === kind && !anchorCategories.has(id)) addDish(item);
    }
  }
  for (const target of plan.featured) addTarget(target);
  return result;
}
