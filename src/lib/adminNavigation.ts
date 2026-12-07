export const restaurantIdValid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export function readAdminLocation(search: string) {
  const p = new URLSearchParams(search), rawOffset = Number(p.get('offset') ?? 0);
  return { search: (p.get('search') ?? '').slice(0, 100),
    offset: Number.isInteger(rawOffset) && rawOffset >= 0 && rawOffset <= 100000 ? Math.floor(rawOffset / 25) * 25 : 0,
    restaurant: p.get('restaurant') || null };
}
export function adminLocation(search: string, offset: number, restaurant: string | null, current = '') {
  const p = new URLSearchParams(current);
  for (const [key, value] of Object.entries({ search, offset: offset ? String(offset) : '', restaurant: restaurant ?? '' })) {
    if (value) p.set(key, value); else p.delete(key);
  }
  return '/admin' + (p.size ? '?' + p.toString() : '');
}

export function adminOverviewFilter(status: string) {
  return { view: 'restaurants', status, publication: 'all', search: '', sort: 'newest' };
}
