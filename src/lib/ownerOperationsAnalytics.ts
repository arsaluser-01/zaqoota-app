export type ServiceKindMetric = { kind: 'waiter' | 'bill' | 'water' | 'assistance'; requests: number; completed: number; average_acceptance_minutes: number | null };
export interface OwnerOperationsReport {
  restaurant_id: string;
  days: 7 | 30;
  start_date: string;
  end_date: string;
  orders: { batches: number; submitted: number; confirmed: number; served: number; cancelled: number };
  best_ordered_items: { name: string; quantity: number }[];
  service: { total: number; completed: number; awaiting_acceptance: number; average_acceptance_minutes: number | null; by_kind: ServiceKindMetric[] };
  feedback: { responses: number; average_rating: number | null; low_ratings: number };
  loyalty: { awards: number; redemptions: number; points_awarded: number; points_redeemed: number };
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid report');
  return value as Record<string, unknown>;
}
function integer(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw Error('Invalid count');
  return value;
}
function average(value: unknown, max: number): number | null {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) throw Error('Invalid average');
  return value;
}
function date(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`))) throw Error('Invalid date');
  return value;
}
function counts<T extends string>(value: unknown, keys: readonly T[]): Record<T, number> {
  const input = object(value);
  return Object.fromEntries(keys.map(key => [key, integer(input[key])])) as Record<T, number>;
}

export function parseOwnerOperationsAnalytics(value: unknown, restaurantId: string, days: 7 | 30): OwnerOperationsReport {
  const input = object(value);
  if (input.restaurant_id !== restaurantId || input.days !== days || input.time_zone !== 'UTC') throw Error('Mismatched report');
  const start = date(input.start_date), end = date(input.end_date);
  if ((Date.parse(end) - Date.parse(start)) / 86400000 !== days - 1) throw Error('Invalid reporting period');
  const orders = counts(input.orders, ['batches', 'submitted', 'confirmed', 'served', 'cancelled'] as const);
  if (orders.submitted + orders.confirmed + orders.served + orders.cancelled !== orders.batches) throw Error('Inconsistent order totals');
  if (!Array.isArray(input.best_ordered_items) || input.best_ordered_items.length > 5) throw Error('Invalid item ranking');
  const seenNames = new Set<string>();
  const best_ordered_items = input.best_ordered_items.map(raw => {
    const row = object(raw);
    const quantity = integer(row.quantity);
    if (typeof row.name !== 'string' || !row.name.trim() || seenNames.has(row.name) || quantity < 1) throw Error('Invalid ranked item');
    seenNames.add(row.name);
    return { name: row.name, quantity };
  });
  const service = object(input.service);
  const serviceTotal = integer(service.total), serviceCompleted = integer(service.completed), awaiting = integer(service.awaiting_acceptance);
  if (serviceCompleted + awaiting > serviceTotal || !Array.isArray(service.by_kind)) throw Error('Inconsistent service totals');
  const kinds = new Set<string>();
  const by_kind = service.by_kind.map(raw => {
    const row = object(raw);
    const allowed = ['waiter', 'bill', 'water', 'assistance'];
    if (typeof row.kind !== 'string' || !allowed.includes(row.kind) || kinds.has(row.kind)) throw Error('Invalid service category');
    kinds.add(row.kind);
    const requests = integer(row.requests), completed = integer(row.completed);
    if (completed > requests) throw Error('Invalid service counts');
    return { kind: row.kind as ServiceKindMetric['kind'], requests, completed, average_acceptance_minutes: average(row.average_acceptance_minutes, 100000) };
  });
  if (by_kind.reduce((sum, row) => sum + row.requests, 0) !== serviceTotal) throw Error('Inconsistent service categories');
  const feedback = object(input.feedback), responses = integer(feedback.responses), low = integer(feedback.low_ratings);
  const averageRating = average(feedback.average_rating, 5);
  if (low > responses || (responses === 0) !== (averageRating === null) || (averageRating !== null && (averageRating < 1 || responses === 0))) throw Error('Inconsistent feedback summary');
  const loyalty = counts(input.loyalty, ['awards', 'redemptions', 'points_awarded', 'points_redeemed'] as const);
  return {
    restaurant_id: restaurantId, days, start_date: start, end_date: end, orders, best_ordered_items,
    service: { total: serviceTotal, completed: serviceCompleted, awaiting_acceptance: awaiting, average_acceptance_minutes: average(service.average_acceptance_minutes, 100000), by_kind },
    feedback: { responses, average_rating: averageRating, low_ratings: low }, loyalty,
  };
}

export async function fetchOwnerOperationsAnalytics(restaurantId: string, days: 7 | 30, signal?: AbortSignal): Promise<OwnerOperationsReport> {
  const { supabase } = await import('./supabase');
  if (!supabase) throw Error('Analytics is unavailable');
  const request = supabase.rpc('get_owner_operations_analytics', { p_restaurant: restaurantId, p_days: days });
  const { data, error } = await (signal ? request.abortSignal(signal) : request);
  if (error) throw error;
  return parseOwnerOperationsAnalytics(data, restaurantId, days);
}
