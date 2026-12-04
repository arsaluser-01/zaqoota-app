import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import CustomerOrderStatus, { CustomerOrderStatusContent } from './CustomerOrderStatus';
import type { CustomerTableOrder } from '../../lib/tableOrders';

vi.mock('../../lib/tableOrders', () => ({ getCustomerTableOrder: vi.fn() }));

describe('read-only table order status', () => {
  it('offers a collapsed status control independently of cart items', () => {
    const html = renderToStaticMarkup(<CustomerOrderStatus code="demo" table="2" />);
    expect(html).toContain('View table order status');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('Submit order');
  });
  it('distinguishes empty, connection failures and served batches', () => {
    const empty = renderToStaticMarkup(<CustomerOrderStatusContent status={{ kind: 'empty' }} />);
    const error = renderToStaticMarkup(<CustomerOrderStatusContent status={{ kind: 'error' }} />);
    const order = { estimated_total: 130, batches: [{ id: 'batch', batch_no: 1, status: 'served', estimated_total: 130,
      lines: [{ id: 'line', quantity: 1, name: 'QA dish' }] }] } as CustomerTableOrder;
    const served = renderToStaticMarkup(<CustomerOrderStatusContent status={{ kind: 'ready', order }} />);
    expect(empty).toContain('No current order');
    expect(error).toContain('Try refreshing');
    expect(served).toContain('Served');
    expect(served).toContain('130');
    expect(served).toContain('QA dish');
    expect(served).toContain('not your final bill');
  });
});
