import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AnalyticsPanel } from './OwnerAnalyticsSection';
import { OwnerOperationsAnalyticsPanel } from './OwnerOperationsAnalytics';
import type { OwnerAnalytics } from '../../lib/ownerAnalytics';
import type { OwnerOperationsReport } from '../../lib/ownerOperationsAnalytics';

vi.mock('../../lib/supabase', () => ({ supabase: null }));
vi.mock('../../lib/useOwnerAnalytics', () => ({ useOwnerAnalytics: () => ({ status: 'loading' }) }));

const eventCounts = { menu_open: 8, item_view: 20, ar_start: 4, ar_failed: 1 };
const emptyCounts = { menu_open: 0, item_view: 0, ar_start: 0, ar_failed: 0 };
const activity: OwnerAnalytics = {
  restaurant_id: 'demo', days: 7, start_date: '2026-12-01', end_date: '2026-12-07',
  generated_at: '2026-12-07T12:00:00Z', time_zone: 'UTC', totals: eventCounts,
  daily: Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-0${i + 1}`, ...(i ? emptyCounts : eventCounts) })),
  popular_dishes: [ { item_id: 'a', name: 'Tea', views: 8 }, { item_id: 'b', name: 'Rice', views: 5 } ],
  unattributed_dish_views: 4,
};
const operations: OwnerOperationsReport = {
  restaurant_id: 'demo', days: 7, start_date: '2026-12-01', end_date: '2026-12-07',
  orders: { batches: 9, submitted: 1, confirmed: 3, served: 4, cancelled: 1 },
  best_ordered_items: [{ name: 'Tea', quantity: 15 }],
  service: { total: 7, completed: 5, accepted: 1, awaiting_acceptance: 1, response_sample_count: 6,
    average_acceptance_minutes: 2.5, by_kind: [{ kind: 'water', requests: 7, completed: 5, accepted: 1,
      awaiting_acceptance: 1, response_sample_count: 6, average_acceptance_minutes: 2.5 }] },
  feedback: { responses: 4, average_rating: 3.5, low_ratings: 1 },
  loyalty: { awards: 4, redemptions: 1, points_awarded: 500, points_redeemed: 50 },
};
const panelProps = { days: 7 as const, onDaysChange: vi.fn(), onRetry: vi.fn(), loading: false, error: null };
const renderOps = (value: 'orders' | 'service' | 'feedback' | 'loyalty', report = operations) =>
  renderToStaticMarkup(<OwnerOperationsAnalyticsPanel report={report} days={7} selection={{ value, onChange: vi.fn() }} />);

describe('scope and accurate owner analytics drill-downs', () => {
  it('shows date and KPI controls, retains exact daily counts, and explains dish share across all views', () => {
    const html = renderToStaticMarkup(<AnalyticsPanel {...panelProps} report={activity} />);
    expect(html).toContain('Analytics date range');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Last 7 days/);
    expect(html).toContain('Menu activity metrics');
    expect(html).toContain('Menu opens by day');
    expect(html).toContain('View daily values');
    expect(html).toContain('all 20 recorded dish views');
    expect(html).toContain('40% of views');
    expect(html).toContain('25% of views');
    expect(html).toContain('4 dish views have no matching dish');
  });

  it('distinguishes unattributed views, actual zero, and report failure', () => {
    const unattributed = { ...activity, popular_dishes: [] };
    expect(renderToStaticMarkup(<AnalyticsPanel {...panelProps} report={unattributed} />))
      .toContain('Dish views were recorded, but no matching dishes were available to rank.');
    const zero = { ...unattributed, totals: emptyCounts, unattributed_dish_views: 0 };
    expect(renderToStaticMarkup(<AnalyticsPanel {...panelProps} report={zero} />)).toContain('No recorded activity in this period');
    const failure = renderToStaticMarkup(<AnalyticsPanel {...panelProps} report={null} error={{kind: 'network', message: 'Connection unavailable'}} />);
    expect(failure).toContain('Missing data is not shown as zero');
    expect(failure).not.toContain('of views');
  });

  it('shows order statuses and top quantities without inventing a full-sales denominator', () => {
    const html = renderOps('orders');
    expect(html).toContain('Order batch status');
    expect(html).toContain('9 in-app batches created in this period');
    expect(html).toContain('Full menu mix and revenue are not available');
    expect(html).toContain('Most ordered dishes');
    expect(html).not.toContain('Private feedback breakdown');
  });

  it('shows service acceptance time with the accepted sample count', () => {
    const html = renderOps('service');
    expect(html).toContain('Service response');
    expect(html).toContain('6 accepted samples');
    expect(html).toContain('Unanswered requests are excluded');
    expect(html).not.toContain('Most ordered dishes');
  });

  it('shows feedback and loyalty in separate scopes without customer or payment claims', () => {
    expect(renderOps('feedback')).toContain('1 of 4 responses');
    expect(renderOps('loyalty')).toContain('Redemption events');
    expect(renderOps('loyalty')).toContain('not unique guests, purchase totals, or cash value');
    expect(renderOps('feedback', { ...operations, feedback: { responses: 0, average_rating: null, low_ratings: 0 } })).toContain('No feedback responses recorded in this period');
  });
});
