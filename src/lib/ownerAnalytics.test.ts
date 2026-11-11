import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchOwnerAnalytics, parseOwnerAnalytics } from './ownerAnalytics';
const mock = vi.hoisted(() => ({ rpc: vi.fn(), configured: true }));
vi.mock('./supabase', () => ({ get supabase() { return mock.configured ? { rpc: mock.rpc } : null; } }));
export function reportFixture(days: 7 | 30 = 7) {
  const daily = Array.from({ length: days }, (_, i) => ({ date: new Date(Date.UTC(2026, 10, 11 - days + 1 + i)).toISOString().slice(0, 10), menu_open: i === 0 ? 1201 : 0, item_view: i === 0 ? 3 : 0, ar_start: 0, ar_failed: 0 }));
  return { restaurant_id: 'a', days, start_date: daily[0].date, end_date: daily[days - 1].date, generated_at: '2026-11-11T10:00:00Z', time_zone: 'UTC', totals: { menu_open: 1201, item_view: 3, ar_start: 0, ar_failed: 0 }, daily, popular_dishes: [{ item_id: null, name: 'Unavailable or deleted dish', views: 3 }], unattributed_dish_views: 3 };
}
describe('owner analytics response boundary', () => {
  beforeEach(() => { mock.configured = true; mock.rpc.mockReset(); });
  it.each([7, 30] as const)('accepts full %i-day aggregates above the raw API page limit', days => {
    expect(parseOwnerAnalytics(reportFixture(days), 'a', days).totals.menu_open).toBe(1201);
  });
  it('rejects another restaurant or date range', () => {
    expect(() => parseOwnerAnalytics(reportFixture(), 'b', 7)).toThrow();
    expect(() => parseOwnerAnalytics(reportFixture(), 'a', 30)).toThrow();
  });
  it.each(['truncated', 'duplicate day', 'inconsistent totals', 'negative count', 'invalid ranking', 'invalid date'])('rejects %s instead of showing false figures', change => {
    const report = reportFixture();
    if (change === 'truncated') report.daily.pop();
    if (change === 'duplicate day') report.daily[1].date = report.daily[0].date;
    if (change === 'inconsistent totals') report.totals.menu_open++;
    if (change === 'negative count') report.daily[1].ar_start = -1;
    if (change === 'invalid ranking') report.popular_dishes[0].views = 4;
    if (change === 'invalid date') report.start_date = '2026-02-31';
    expect(() => parseOwnerAnalytics(report, 'a', 7)).toThrow();
  });
  it.each([['PGRST202', 'unavailable'], ['42501', 'forbidden'], ['PGRST301', 'forbidden'], ['XX000', 'network']])('handles API error %s without fabricating zeros', async (code, kind) => {
    mock.rpc.mockResolvedValue({ error: { code } });
    expect(await fetchOwnerAnalytics('a', 7)).toMatchObject({ data: null, error: { kind } });
  });
  it('passes the exact restaurant, period and abort signal to the API', async () => {
    const signal = new AbortController().signal;
    const abortSignal = vi.fn().mockResolvedValue({ data: reportFixture(), error: null });
    mock.rpc.mockReturnValue({ abortSignal });
    expect((await fetchOwnerAnalytics('a', 7, signal)).data?.totals.menu_open).toBe(1201);
    expect(mock.rpc).toHaveBeenCalledWith('get_owner_analytics', { p_restaurant: 'a', p_days: 7 });
    expect(abortSignal).toHaveBeenCalledWith(signal);
  });
  it('handles malformed responses, missing setup and transport exceptions', async () => {
    mock.rpc.mockResolvedValue({ data: {}, error: null });
    expect((await fetchOwnerAnalytics('a', 7)).error?.kind).toBe('invalid_response');
    mock.rpc.mockRejectedValue(new Error('offline'));
    expect((await fetchOwnerAnalytics('a', 7)).error?.kind).toBe('network');
    mock.configured = false;
    expect((await fetchOwnerAnalytics('a', 7)).error?.kind).toBe('unavailable');
  });
});
