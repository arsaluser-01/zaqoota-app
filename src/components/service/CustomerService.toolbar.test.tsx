import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import CustomerService, { completedServiceCounts } from './CustomerService';
import CustomerOrderStatus from './CustomerOrderStatus';

vi.mock('../../lib/supabase', () => ({ supabase: null }));
vi.mock('../../lib/tableOrders', () => ({ getCustomerTableOrder: vi.fn() }));

describe('guest table tools', () => {
  it('keeps post-visit links out of the table controls', () => {
    const html = renderToStaticMarkup(
      <CustomerService code="qa" table="1"
        orderStatus={renderToolbar => <CustomerOrderStatus code="qa" table="1" renderToolbar={renderToolbar} />} />,
    );
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('href="#restaurant-feedback"');
    expect(html).not.toContain('href="#restaurant-loyalty"');
    expect(html).not.toContain('Checking your table order');
  });

  it('does not offer disabled features or invent an order for a menu without one', () => {
    const html = renderToStaticMarkup(<CustomerService code="qa" table="1" />);
    expect(html).toBe('');
  });

  it('groups repeated completed requests separately from active or expired ones', () => {
    expect(completedServiceCounts([
      { kind: 'bill', status: 'completed' },
      { kind: 'bill', status: 'completed' },
      { kind: 'bill', status: 'pending' },
      { kind: 'water', status: 'expired' },
      { kind: 'waiter', status: 'accepted' },
      { kind: 'assistance', status: 'completed' },
    ])).toEqual([['bill', 2], ['assistance', 1]]);
  });
});
