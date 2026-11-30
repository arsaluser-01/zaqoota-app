import { describe, expect, it } from 'vitest';
import { parseOwnerOperationsAnalytics } from './ownerOperationsAnalytics';

const end = new Date().toISOString().slice(0, 10);
const start = new Date(Date.parse(`${end}T00:00:00Z`) - 6 * 86400000).toISOString().slice(0, 10);
const report = {
  restaurant_id: 'restaurant-a', days: 7, start_date: start, end_date: end, time_zone: 'UTC',
  orders: { batches: 3, submitted: 1, confirmed: 1, served: 1, cancelled: 0 },
  best_ordered_items: [{ name: 'Dish A', quantity: 2 }],
  service: { total: 1, completed: 1, awaiting_acceptance: 0, average_acceptance_minutes: 1.5, by_kind: [{ kind: 'waiter', requests: 1, completed: 1, average_acceptance_minutes: 1.5 }] },
  feedback: { responses: 1, average_rating: 4, low_ratings: 0 },
  loyalty: { awards: 1, redemptions: 0, points_awarded: 1, points_redeemed: 0 },
};

describe('owner operations analytics response boundary', () => {
  it('accepts a complete report for the selected tenant and period', () => {
    expect(parseOwnerOperationsAnalytics(report, 'restaurant-a', 7).orders.confirmed).toBe(1);
  });
  it('rejects another tenant or a mismatched range', () => {
    expect(() => parseOwnerOperationsAnalytics(report, 'restaurant-b', 7)).toThrow();
    expect(() => parseOwnerOperationsAnalytics(report, 'restaurant-a', 30)).toThrow();
  });
  it('rejects inconsistent states and item values', () => {
    expect(() => parseOwnerOperationsAnalytics({ ...report, orders: { ...report.orders, cancelled: 4 } }, 'restaurant-a', 7)).toThrow();
    expect(() => parseOwnerOperationsAnalytics({ ...report, best_ordered_items: [{ name: ' ', quantity: 1 }] }, 'restaurant-a', 7)).toThrow();
  });
  it('requires feedback aggregates and loyalty counts to remain consistent', () => {
    expect(() => parseOwnerOperationsAnalytics({ ...report, feedback: { responses: 0, average_rating: 4, low_ratings: 0 } }, 'restaurant-a', 7)).toThrow();
    expect(() => parseOwnerOperationsAnalytics({ ...report, loyalty: { ...report.loyalty, points_redeemed: -1 } }, 'restaurant-a', 7)).toThrow();
  });
});
