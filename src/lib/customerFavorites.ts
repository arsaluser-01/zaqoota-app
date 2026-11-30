const keyFor = (restaurantCode: string) => `zaqoota:customer-favorites:${restaurantCode}`;

export function getCustomerFavorites(restaurantCode: string): string[] {
  if (!restaurantCode || typeof window === 'undefined') return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(keyFor(restaurantCode)) ?? '[]');
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string'))] : [];
  } catch {
    return [];
  }
}

export function toggleCustomerFavorite(restaurantCode: string, dishId: string | number): string[] {
  const current = getCustomerFavorites(restaurantCode);
  const id = String(dishId);
  const next = current.includes(id) ? current.filter(saved => saved !== id) : [...current, id];
  if (restaurantCode && typeof window !== 'undefined') {
    try { window.localStorage.setItem(keyFor(restaurantCode), JSON.stringify(next)); } catch { /* Storage may be disabled; the current view can still update. */ }
  }
  return next;
}
