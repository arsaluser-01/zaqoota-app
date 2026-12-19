import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import AdminOverview from './AdminOverview';
const data = {
  counts: {
    restaurants: 30,
    published: 20,
    draft: 10,
    active: 12,
    pending: 3,
    expired: 2,
    suspended: 1,
    unassigned: 4,
    upcoming: 2,
    grace: 6,
    active_dishes: 80,
    active_ar: 5,
    over_capacity: 0,
  },
  financial: {
    outstanding_paisa: 199000,
    verified_receipts_paisa: 299000,
    unverified_receipts_paisa: 50000,
    unallocated_credit_paisa: 10000,
  },
  renewals: [],
  packages: [],
  recent_actions: [],
};
describe('Admin operations overview', () => {
  it('separates verified receipts, outstanding charges and unverified money', () => {
    const html = renderToStaticMarkup(
      <AdminOverview data={data} onOpen={() => {}} onFilter={() => {}} />,
    );
    for (const label of [
      'Outstanding charges',
      'Verified receipts',
      'Awaiting verification',
      'Unallocated credit',
      'Charges are not revenue',
    ])
      expect(html).toContain(label);
    expect(html).toContain('1,990');
    expect(html).toContain('2,990');
    expect(html).toContain('No active agreements expire');
  });
  it('shows actionable warnings and honest empty history without fabricated values', () => {
    const html = renderToStaticMarkup(
      <AdminOverview data={data} onOpen={() => {}} onFilter={() => {}} />,
    );
    const top = html.slice(html.indexOf('aria-label="Restaurant filters"'), html.indexOf('Needs attention'));
    expect(top).toContain('Without an agreement');
    expect(top).toContain('Expired');
    expect((html.match(/Without an agreement/g) ?? [])).toHaveLength(1);
    expect(html).not.toContain('2 expired agreements');
    expect(html).toContain('<details');
    expect(html).toContain('More overview details');
    expect(html).toContain('No operator activity recorded');
    expect(html).not.toContain('Sales');
  });
  it('puts the actionable queue above secondary publication and billing summaries', () => {
    const html = renderToStaticMarkup(<AdminOverview data={data} onOpen={() => {}} onFilter={() => {}} />);
    const queue = html.indexOf('Needs attention');
    expect(queue).toBeGreaterThan(-1);
    expect(queue).toBeLessThan(html.indexOf('Publication &amp; access'));
    expect(queue).toBeLessThan(html.indexOf('Billing position'));
  });
  it('does not expose a placeholder dashboard before data arrives', () => {
    expect(
      renderToStaticMarkup(
        <AdminOverview data={null} onOpen={() => {}} onFilter={() => {}} />,
      ),
    ).toBe('');
  });
});
