import { CartItem } from '../types/cart';
import { MenuItem } from '../types/menu';
import { toMinor } from './offers';

const STORAGE_PREFIX = 'zaqoota_local_cart_';

/** Only items returned by the current public menu remain selectable. */
export function reconcileLocalCart(saved: CartItem[], menuItems: MenuItem[], currency: string): { items: CartItem[]; changed: boolean } {
  const current = new Map(menuItems.map(item => [String(item.id), item]));
  const items: CartItem[] = [];
  let changed = false;
  for (const previous of saved) {
    const item = current.get(String(previous.id));
    if (!item || item.is_archived || item.is_available === false || !Number.isSafeInteger(previous.quantity) || previous.quantity <= 0 ||
      !Number.isFinite(item.price) || item.price < 0) {
      changed = true;
      continue;
    }
    const next = { id: item.id, name: item.name, price: item.price, currency,
      poster_path: item.poster_path, quantity: previous.quantity, ...(item.offer ? { offer: item.offer } : {}) };
    if (String(previous.id) !== String(next.id) || previous.name !== next.name || previous.price !== next.price ||
      previous.currency !== next.currency || previous.poster_path !== next.poster_path ||
      JSON.stringify(previous.offer) !== JSON.stringify(next.offer)) changed = true;
    items.push(next);
  }
  return { items, changed };
}

/** Replace any matching loose bundle ingredients with an explicitly chosen bundle. */
export function applyBundleUpgrade(cart: CartItem[], bundle: MenuItem, currency: string): CartItem[] | null {
  const partsById = new Map<string, { id: string; quantity: number }>();
  for (const part of bundle.offer?.contents ?? []) {
    if (!part.id || !Number.isSafeInteger(part.quantity) || part.quantity <= 0) continue;
    const id = String(part.id);
    const existing = partsById.get(id);
    partsById.set(id, { id, quantity: (existing?.quantity ?? 0) + part.quantity });
  }
  const parts = [...partsById.values()];
  const matching = parts.flatMap(part => {
    const item = cart.find(line => String(line.id) === part.id);
    return item ? [{ part, item }] : [];
  });
  if (!parts.length || matching.length !== parts.length) return null;

  const quantity = Math.min(...matching.map(({ part, item }) => Math.floor(item.quantity / part.quantity)));
  if (!Number.isSafeInteger(quantity) || quantity < 1) return null;

  const consumed = new Map(matching.map(({ part }) => [part.id, part.quantity * quantity]));
  const next = cart.flatMap(item => {
    const remaining = item.quantity - (consumed.get(String(item.id)) ?? 0);
    return remaining > 0 ? [{ ...item, quantity: remaining }] : [];
  });
  const bundleId = String(bundle.id);
  const existing = next.find(item => String(item.id) === bundleId);
  if (existing) return next.map(item => String(item.id) === bundleId
    ? { ...item, quantity: item.quantity + quantity, price: bundle.price, name: bundle.name, offer: bundle.offer }
    : item);
  return [...next, {
    id: bundle.id, name: bundle.name, price: bundle.price, currency,
    poster_path: bundle.poster_path, quantity, ...(bundle.offer ? { offer: bundle.offer } : {}),
  }];
}

export function getLocalCart(restaurantCode: string): CartItem[] {
  if (typeof window === 'undefined' || !restaurantCode) return [];
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${restaurantCode}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item) => item && item.id != null && typeof item.quantity === 'number' && item.quantity > 0
      );
    }
    return [];
  } catch {
    return [];
  }
}

export function saveLocalCart(restaurantCode: string, items: CartItem[]): void {
  if (typeof window === 'undefined' || !restaurantCode) return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${restaurantCode}`, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalCart(restaurantCode: string): void {
  if (typeof window === 'undefined' || !restaurantCode) return;
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${restaurantCode}`);
  } catch {
    // Ignore storage quota errors
  }
}

export function calculateCartTotals(items: CartItem[]): { totalCount: number; totalAmount: number } {
  let totalCount = 0;
  let totalMinor = 0;

  for (const item of items) {
    const qty = Math.max(0, item.quantity || 0);
    totalCount += qty;
    totalMinor += qty * (Number.isFinite(item.price) ? toMinor(item.price) : 0);
  }

  return { totalCount, totalAmount: totalMinor / 100 };
}
