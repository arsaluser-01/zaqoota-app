import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import CustomerOrderStatus, { currentCustomerOrderStatus, CustomerOrderStatusContent } from './CustomerOrderStatus';
import type { CustomerTableOrder } from '../../lib/tableOrders';

vi.mock('../../lib/tableOrders', () => ({ getCustomerTableOrder: vi.fn() }));

describe('read-only table order status', () => {
  it('offers a collapsed status control independently of cart items', () => {
    const html = renderToStaticMarkup(<CustomerOrderStatus code="demo" table="2" />);
    expect(html).toContain('View table order status');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls=');
    expect(html).toContain('>Table order<');
    expect(html).not.toContain('Checking your table order');
    expect(html).not.toContain('Submit order');
  });
  it('distinguishes empty, connection failures and served batches', () => {
    const empty = renderToStaticMarkup(<CustomerOrderStatusContent status={{ kind: 'empty' }} />);
    const error = renderToStaticMarkup(<CustomerOrderStatusContent status={{ kind: 'error' }} />);
    const order = { session_status: 'open', estimated_total: 130, batches: [{ id: 'batch', batch_no: 1, status: 'served', estimated_total: 130,
      lines: [{ id: 'line', quantity: 1, name: 'QA dish' }] }] } as CustomerTableOrder;
    const served = renderToStaticMarkup(<CustomerOrderStatusContent status={currentCustomerOrderStatus(order)} />);
    expect(empty).toContain('No current order');
    expect(error).toContain('Try refreshing');
    expect(served).toContain('Served');
    expect(served).toContain('130');
    expect(served).toContain('QA dish');
    expect(served).toContain('1 item across 1 active batch');
    expect(served).toContain('not your final bill');
    const closed = renderToStaticMarkup(<CustomerOrderStatusContent
      status={currentCustomerOrderStatus({ ...order, session_status: 'closed' })} />);
    expect(closed).toContain('No current order');
    expect(closed).not.toContain('QA dish');
    expect(closed).not.toContain('Served');
  });
  it('shows separate batches but excludes cancellations from the active counts', () => {
    const order = { session_status: 'open', estimated_total: 130, batches: [
      { id: 'one', batch_no: 1, status: 'submitted', estimated_total: 130, lines: [{ id: 'line-1', quantity: 2, name: 'QA dish' }] },
      { id: 'two', batch_no: 2, status: 'cancelled', estimated_total: 150, lines: [{ id: 'line-2', quantity: 4, name: 'Cancelled dish' }] },
    ] } as CustomerTableOrder;
    const html = renderToStaticMarkup(<CustomerOrderStatusContent status={currentCustomerOrderStatus(order)} />);
    expect(html).toContain('2 items across 1 active batch');
    expect(html).toContain('1 awaiting confirmation');
    expect(html).toContain('Cancelled dish');
    expect(html).not.toContain('6 items');
  });
});

