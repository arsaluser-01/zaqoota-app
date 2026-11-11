import { supabase } from './supabase';
export const analyticsMetrics = ['menu_open', 'item_view', 'ar_start', 'ar_failed'] as const;
export type AnalyticsMetric = typeof analyticsMetrics[number];
export type AnalyticsDays = 7 | 30;
export type EventCounts = Record<AnalyticsMetric, number>;
export interface AnalyticsDay extends EventCounts { date: string; }
export interface PopularDish { item_id: string | null; name: string; views: number; }
export interface OwnerAnalytics {
  restaurant_id: string;
  days: AnalyticsDays;
  start_date: string;
  end_date: string;
  generated_at: string;
  time_zone: 'UTC';
  totals: EventCounts;
  daily: AnalyticsDay[];
  popular_dishes: PopularDish[];
  unattributed_dish_views: number;
}
export interface AnalyticsError { kind: 'unavailable' | 'forbidden' | 'network' | 'invalid_response'; message: string; }
export type AnalyticsResult = { data: OwnerAnalytics; error: null } | { data: null; error: AnalyticsError };
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid report');
  return value as Record<string, unknown>;
}
function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw Error('Invalid count');
  return value;
}
function counts(value: unknown): EventCounts {
  const input = record(value);
  return Object.fromEntries(analyticsMetrics.map(key => [key, count(input[key])])) as EventCounts;
}
function date(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) !== value) throw Error('Invalid date');
  return value;
}
/** Reject mismatched restaurant/period or partial/truncated aggregates instead of showing misleading totals. */
export function parseOwnerAnalytics(value: unknown, restaurantId: string, days: AnalyticsDays): OwnerAnalytics {
  const input = record(value);
  if (input.restaurant_id !== restaurantId || input.days !== days || input.time_zone !== 'UTC') throw Error('Mismatched report');
  const start = date(input.start_date), end = date(input.end_date);
  if ((Date.parse(end) - Date.parse(start)) / 86400000 !== days - 1) throw Error('Invalid period');
  if (typeof input.generated_at !== 'string' || !Number.isFinite(Date.parse(input.generated_at))) throw Error('Invalid timestamp');
  if (!Array.isArray(input.daily) || input.daily.length !== days) throw Error('Incomplete report');
  const daily = input.daily.map((value, index) => {
    const row = record(value), day = date(row.date);
    if (day !== new Date(Date.parse(start) + index * 86400000).toISOString().slice(0, 10)) throw Error('Missing daily bucket');
    return { date: day, ...counts(row) };
  });
  const totals = counts(input.totals);
  for (const key of analyticsMetrics) if (daily.reduce((sum, row) => sum + row[key], 0) !== totals[key]) throw Error('Inconsistent report');
  if (!Array.isArray(input.popular_dishes) || input.popular_dishes.length > 10) throw Error('Invalid ranking');
  const seen = new Set();
  const popular = input.popular_dishes.map(value => {
    const row = record(value);
    if ((row.item_id !== null && (typeof row.item_id !== 'string' || !row.item_id)) || typeof row.name !== 'string' || !row.name.trim() || seen.has(row.item_id)) throw Error('Invalid dish');
    seen.add(row.item_id);
    const views = count(row.views); if (!views) throw Error('Invalid dish count');
    return { item_id: row.item_id as string | null, name: row.name, views };
  });
  if (popular.reduce((sum, row) => sum + row.views, 0) > totals.item_view) throw Error('Inconsistent ranking');
  const unattributed = count(input.unattributed_dish_views);
  if (unattributed > totals.item_view) throw Error('Invalid unattributed count');
  return { restaurant_id: restaurantId, days, start_date: start, end_date: end, generated_at: input.generated_at, time_zone: 'UTC', totals, daily, popular_dishes: popular, unattributed_dish_views: unattributed };
}
export async function fetchOwnerAnalytics(restaurantId: string, days: AnalyticsDays, signal?: AbortSignal): Promise<AnalyticsResult> {
  if (!supabase) return { data: null, error: { kind: 'unavailable', message: 'Analytics reporting is not available right now.' } };
  try {
    const request = supabase.rpc('get_owner_analytics', { p_restaurant: restaurantId, p_days: days });
    const { data, error } = await (signal ? request.abortSignal(signal) : request);
    if (error) {
      if (error.code === 'PGRST202' || error.code === '42883') return { data: null, error: { kind: 'unavailable', message: 'Analytics reporting is not available yet. Please contact support.' } };
      if (error.code === '42501' || error.code === 'PGRST301' || error.code === 'PGRST303') return { data: null, error: { kind: 'forbidden', message: 'You do not have access to analytics for this restaurant. Please sign in with an assigned account.' } };
      return { data: null, error: { kind: 'network', message: 'Activity could not be loaded. Check your connection and try again.' } };
    }
    try { return { data: parseOwnerAnalytics(data, restaurantId, days), error: null }; }
    catch { return { data: null, error: { kind: 'invalid_response', message: 'Activity could not be verified. Please try again or contact support.' } }; }
  } catch {
    return { data: null, error: { kind: 'network', message: 'Activity could not be loaded. Check your connection and try again.' } };
  }
}
