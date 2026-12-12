import { fetchPublicMenu, supabase } from './supabase';
import { pricedDishes, type OfferSnapshot } from './offers';
import type { MenuFetchResult } from '../types/menu';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
function price(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}
function timestamp(value: unknown): value is string {
  return text(value) && Number.isFinite(Date.parse(value));
}
function isOfferSnapshot(value: unknown): value is OfferSnapshot {
  return record(value) && timestamp(value.as_of) &&
    (value.refresh_at === null || timestamp(value.refresh_at)) &&
    Array.isArray(value.discounts) && value.discounts.every(row =>
      record(row) && text(row.id) && text(row.dish_id) && text(row.title) &&
      price(row.original) && price(row.price) && row.price < row.original &&
      (row.kind === undefined || row.kind === 'percent' || row.kind === 'fixed') &&
      (row.amount === undefined || (price(row.amount) && row.amount > 0))) &&
    Array.isArray(value.bundles) && value.bundles.every(row =>
      record(row) && text(row.id) && text(row.title) && price(row.original) &&
      price(row.separate) && price(row.price) && row.price < row.separate &&
      (row.badge == null || typeof row.badge === 'string') &&
      (row.poster_path === null || typeof row.poster_path === 'string') &&
      Array.isArray(row.contents) && row.contents.length > 0 && row.contents.every(part =>
        record(part) && (part.id === undefined || text(part.id)) && text(part.name) &&
        (part.name_ur === undefined || text(part.name_ur)) && (part.size_choice_id === undefined || text(part.size_choice_id)) &&
        typeof part.quantity === 'number' && Number.isSafeInteger(part.quantity) && part.quantity > 0));
}

function menuId(value: unknown): boolean {
  return text(value) || (typeof value === 'number' && Number.isSafeInteger(value));
}
function menuText(value: unknown): boolean {
  return value == null || typeof value === 'string';
}
function hasDisplayableMenu(value: unknown): boolean {
  return record(value) && record(value.restaurant) && text(value.restaurant.name) &&
    Array.isArray(value.categories) && value.categories.every(category =>
      record(category) && menuId(category.id) && text(category.name) && menuText(category.name_ur)) &&
    Array.isArray(value.items) && value.items.every(item =>
      record(item) && menuId(item.id) && (item.category_id === null || menuId(item.category_id)) && text(item.name) &&
      price(item.price) && menuText(item.description) && menuText(item.name_ur) && menuText(item.description_ur) &&
      (item.order_options == null || (Array.isArray(item.order_options) && item.order_options.every(group =>
        record(group) && menuText(group.name_ur) && Array.isArray(group.choices) && group.choices.every(choice =>
          record(choice) && menuText(choice.name_ur))))));
}

export async function readPublicOffers(code: string): Promise<OfferSnapshot | null> {
  if (!supabase || code.toLowerCase() === 'demo') return null;
  try {
    const { data, error } = await supabase.rpc('get_menu_offers', { p_code: code });
    return !error && isOfferSnapshot(data) ? data : null;
  } catch {
    return null;
  }
}

async function readMenu(code: string): Promise<MenuFetchResult> {
  try {
    return await fetchPublicMenu(code);
  } catch {
    return { data: null, error: 'Could not reach the menu service.', errorType: 'network_error' };
  }
}

export async function fetchPricedMenu(code: string) {
  const [menu, snapshot] = await Promise.all([readMenu(code), readPublicOffers(code)]);
  if (menu.errorType || !menu.data) return { ...menu, data: null, snapshot: null };
  if (!hasDisplayableMenu(menu.data)) return {
    data: null, error: 'The menu response was incomplete.', errorType: 'server_error' as const, snapshot: null,
  };

  const { categories, items } = menu.data;
  if (!items.some(item => item.category_id === null)) {
    return { ...menu, data: { ...menu.data, items: pricedDishes(items, snapshot) }, snapshot };
  }

  // A NULL category is a valid published item. Group it for display only.
  // Never send a synthetic category to the server or modify an item's actual ID.
  const used = new Set([...categories.map(category => String(category.id)), ...items.map(item => String(item.category_id))]);
  let other = '__foodlantern_other_items__';
  while (used.has(other)) other += '_';
  const displayItems = items.map(item => item.category_id === null ? { ...item, category_id: other } : item);
  return {
    ...menu,
    data: {
      ...menu.data,
      categories: [...categories, { id:other, name:'Other items', name_ur:'دیگر آئٹمز' }],
      items: pricedDishes(displayItems, snapshot),
    },
    snapshot,
  };
}
