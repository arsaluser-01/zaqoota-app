import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AnalyticsPanel } from './OwnerAnalyticsSection';
import { OwnerAnalytics } from '../../lib/ownerAnalytics';
vi.mock('../../lib/supabase', () => ({ supabase: null }));
const daily = Array.from({length: 7}, (_, i) => ({date: `2026-11-${String(i + 1).padStart(2, '0')}`, menu_open: 0, item_view: 0, ar_start: 0, ar_failed: 0}));
const report: OwnerAnalytics = {restaurant_id: 'a', days: 7, start_date: '2026-11-01', end_date: '2026-11-07', generated_at: '2026-11-07T10:00:00Z', time_zone: 'UTC', totals: {menu_open: 0, item_view: 0, ar_start: 0, ar_failed: 0}, daily, popular_dishes: [], unattributed_dish_views: 0};
const render = (extra = {}) => renderToStaticMarkup(<AnalyticsPanel days={7} onDaysChange={() => {}} onRetry={() => {}} loading={false} error={null} report={report} {...extra} />);
describe('owner analytics presentation', () => {
  it('shows an honest empty state and a wider period action', () => {
    const html = render();
    expect(html).toContain('No recorded activity in this period');
    expect(html).toContain('This does not prove that nobody visited');
    expect(html).toContain('Try last 30 days');
    expect(html).toContain('not every launch tap or successful table placement');
  });
  it('hides stale report numbers during loading and errors', () => {
    const stale = {...report, totals: {...report.totals, menu_open: 98765}};
    for (const extra of [{loading: true}, {error: {kind: 'network', message: 'Offline'}}]) {
      const html = render({...extra, report: stale});
      expect(html).not.toContain('98,765');
      expect(html).not.toContain('No recorded activity');
    }
    expect(render({error: {kind: 'network', message: 'Offline'}})).toContain('Try again');
  });
  it('keeps the selected range button available when the empty-state shortcut disappears', () => {
    for (const extra of [{loading:true}, {error: {kind: 'network', message: 'Offline'}}]) {
      const html = render({...extra, days:30});
      expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*>Last 30 days<\/button>/);
      expect(html).not.toContain('Try last 30 days');
    }
  });
  it('provides an accessible chart, exact daily values and escaped dish names', () => {
    const html = render({report: {...report, totals: {...report.totals, item_view: 2}, daily: daily.map((d,i) => ({...d,item_view:i===0?2:0})), popular_dishes: [{item_id: 'dish', name: '<script>bad</script>', views: 2}]}});
    expect(html).toContain('role="img"');
    expect(html).toContain('View daily values');
    expect(html).toContain('&lt;script&gt;bad&lt;/script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).toContain('aria-pressed="true"');
  });
  it('renders chart labels as text without React title warnings, including zero-count days', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const html = render({report: {...report, totals: {...report.totals, menu_open: 1234}, daily: daily.map((day, i) => ({...day, menu_open: i === 0 ? 1234 : 0}))}});
      expect(errors).not.toHaveBeenCalled();
      expect(warnings).not.toHaveBeenCalled();
      const labelledBy = html.match(/role="img" aria-labelledby="(\S+) (\S+)"/)?.slice(1);
      expect(labelledBy).toHaveLength(2);
      expect(html).toContain(`<title id="${labelledBy?.[0]}">Menu opens by UTC day</title>`);
      expect(html).toContain(`<desc id="${labelledBy?.[1]}">1,234 recorded events from 1 Nov 2026 to 7 Nov 2026. Exact daily values are available below.</desc>`);
      expect(html).toContain('<title>1 Nov 2026: 1,234 menu opens</title>');
      expect(html).toContain('<title>2 Nov 2026: 0 menu opens</title>');
    } finally {
      errors.mockRestore();
      warnings.mockRestore();
    }
  });
});
