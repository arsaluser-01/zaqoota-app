import type { CartItem } from '../types/cart';
import type { MenuItem, DishOptionSelections } from '../types/menu';
import { reconcileLocalCart } from './cart';
import { TABLE_ORDER_LIMITS, tableOrderLimitNotice } from './tableOrderLimits';
import { bundleCartItem, type OfferSnapshot } from './offers';

type HistoryLine = { menu_item_id: string | null; offer_id: string | null; quantity: number; components: unknown[] };
export type ReorderHistory = { lines: HistoryLine[] };

export function buildCustomerReorder(order: ReorderHistory, dishes: MenuItem[], offers: OfferSnapshot | null, currency: string) {
  const current = new Map(dishes.map(item => [String(item.id), item]));
  const availableBundles = offers?.bundles ?? [];
  const seeds: CartItem[] = [];
  let unavailable = 0;
  for (const line of order.lines) {
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > TABLE_ORDER_LIMITS.lineQuantity) { unavailable++; continue; }
    if (line.menu_item_id) {
      const item = current.get(line.menu_item_id);
      if (!item || item.is_archived || item.is_available === false) { unavailable++; continue; }
      const selections: DishOptionSelections = {};
      for (const component of line.components ?? []) {
        if (!component || typeof component !== 'object') continue;
        const snapshot = component as Record<string, unknown>;
        if (typeof snapshot.group_id !== 'string' || typeof snapshot.choice_id !== 'string') continue;
        selections[snapshot.group_id] = [...new Set([...(selections[snapshot.group_id] ?? []), snapshot.choice_id])];
      }
      seeds.push({ id: item.id, sourceId: item.id, name: item.name, price: item.price, currency,
        poster_path: item.poster_path, quantity: line.quantity,
        ...(Object.keys(selections).length ? { optionSelections: selections } : {}) });
      continue;
    }
    const bundle = line.offer_id ? availableBundles.find(candidate => candidate.id === line.offer_id) : undefined;
    if (!bundle) { unavailable++; continue; }
    const item = bundleCartItem(bundle);
    seeds.push({ id: item.id, sourceId: item.id, lineKey: String(item.id), name: item.name, price: item.price,
      currency, poster_path: item.poster_path, quantity: line.quantity, ...(item.offer ? { offer: item.offer } : {}) });
  }
  const fresh = reconcileLocalCart(seeds, [...dishes, ...availableBundles.map(bundleCartItem)], currency);
  return { items: fresh.items, unavailable: unavailable + Math.max(0, seeds.length - fresh.items.length), changed: fresh.changed };
}

export function mergeReorderItems(current: CartItem[], previous: CartItem[]): CartItem[] | null {
  const merged = current.map(item => ({ ...item }));
  for (const item of previous) {
    const key = item.lineKey ?? String(item.id);
    const existing = merged.find(candidate => (candidate.lineKey ?? String(candidate.id)) === key);
    if (existing) {
      const quantity = existing.quantity + item.quantity;
      if (quantity > TABLE_ORDER_LIMITS.lineQuantity) return null;
      existing.quantity = quantity;
    } else merged.push({ ...item });
  }
  if (tableOrderLimitNotice(merged)) return null;
  return merged;
}
