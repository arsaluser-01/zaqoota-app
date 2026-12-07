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

export const adminSubscriptionStatuses = ['all','active','grace','pending','upcoming','expired','suspended','unassigned'] as const;

export function readAdminControls(search: string) {
  const params = new URLSearchParams(search);
  const accepted = <T extends string>(value: string | null, choices: readonly T[], fallback: T): T =>
    value !== null && (choices as readonly string[]).includes(value) ? value as T : fallback;
  return {
    view: params.get('view') === 'restaurants' ? 'restaurants' : 'overview',
    publication: accepted(params.get('publication'), ['all', 'published', 'draft'] as const, 'all'),
    status: accepted(params.get('status'), adminSubscriptionStatuses, 'all'),
    sort: accepted(params.get('sort'), ['newest', 'name', 'renewal'] as const, 'newest'),
  };
}

export function adminDirectoryPageOffset(offset: number, total: unknown) {
  if (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0 || offset < total) return offset;
  return total === 0 ? 0 : Math.floor((total - 1) / 25) * 25;
}
