import { CartItem } from '../types/cart';
import { MenuItem } from '../types/menu';

const STORAGE_PREFIX = 'zaqoota_local_cart_';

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
  let totalAmount = 0;

  for (const item of items) {
    const qty = Math.max(0, item.quantity || 0);
    totalCount += qty;
    totalAmount += qty * (typeof item.price === 'number' ? item.price : 0);
  }

  return { totalCount, totalAmount };
}
