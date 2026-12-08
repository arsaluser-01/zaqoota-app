import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OwnerOperationsAnalytics, OwnerOperationsAnalyticsPanel } from './OwnerOperationsAnalytics';
import type { OwnerOperationsReport } from '../../lib/ownerOperationsAnalytics';

const report: OwnerOperationsReport = {
  restaurant_id: 'synthetic', days: 7, start_date: '2026-11-25', end_date: '2026-12-01',
  orders: { batches: 3, submitted: 1, confirmed: 1, served: 1, cancelled: 0 },
  best_ordered_items: [{ name: 'Chicken Biryani', quantity: 5 }],
  service: { total: 2, completed: 1, accepted: 0, awaiting_acceptance: 1, response_sample_count: 1, average_acceptance_minutes: 2.5,
    by_kind: [{ kind: 'waiter', requests: 2, completed: 1, accepted: 0, awaiting_acceptance: 1, response_sample_count: 1, average_acceptance_minutes: 2.5 }] },
  feedback: { responses: 1, average_rating: 4, low_ratings: 0 },
  loyalty: { awards: 2, redemptions: 1, points_awarded: 20, points_redeemed: 5 },
};

describe('owner operations analytics presentation', () => {
  it('explains current order states and excludes unanswered requests from the average', () => {
    const html = renderToStaticMarkup(<OwnerOperationsAnalyticsPanel report={report} days={7} />);
    expect(html).toContain('current states');
    expect(html).toContain('1 awaiting · 0 accepted · 1 completed');
    expect(html).toContain('1 accepted responses');
    expect(html).toContain('Unanswered requests are excluded');
    expect(html).toContain('not POS bills or settled revenue');
    expect(html).toContain('Chicken Biryani');
  });
  it('renders a named focus destination even before operations have loaded', () => {
    const html = renderToStaticMarkup(<OwnerOperationsAnalytics restaurantId="synthetic" days={7} />);
    expect(html).toMatch(/role="region" aria-label="Restaurant operations report" tabindex="-1"/);
    expect(html).toContain('Loading operational activity');
  });
  it('uses singular or plural language for actionable low ratings', () => {
    const cases = [
      [1, '1 recent rating was 1 or 2 stars'],
      [2, '2 recent ratings were 1 or 2 stars'],
    ] as const;
    for (const [low_ratings, message] of cases) {
      const html = renderToStaticMarkup(<OwnerOperationsAnalyticsPanel report={{...report, feedback: { responses: 2, average_rating: 2, low_ratings }}} days={7} />);
      expect(html).toContain(message);
    }
  });
  it('shows explicit empty-period states without implying missing data is zero', () => {
    const empty: OwnerOperationsReport = {
      ...report,
      orders: { batches: 0, submitted: 0, confirmed: 0, served: 0, cancelled: 0 },
      best_ordered_items: [],
      service: { total: 0, completed: 0, accepted: 0, awaiting_acceptance: 0, response_sample_count: 0, average_acceptance_minutes: null, by_kind: [] },
      feedback: { responses: 0, average_rating: null, low_ratings: 0 },
      loyalty: { awards: 0, redemptions: 0, points_awarded: 0, points_redeemed: 0 },
    };
    const html = renderToStaticMarkup(<OwnerOperationsAnalyticsPanel report={empty} days={30} />);
    expect(html).toContain('last 30 UTC days');
    expect(html).toContain('No non-cancelled orders in this period.');
    expect(html).toContain('No guest service requests in this period.');
    expect(html).toContain('No feedback recorded in this period');
    expect(html).toContain('—');
  });
});
