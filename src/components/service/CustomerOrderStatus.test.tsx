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
  it('only offers the private feedback shortcut when the matching menu confirms it', () => {
    const status = { kind: 'closed-visit' } as const;
    const ready = renderToStaticMarkup(<CustomerOrderStatusContent status={status} feedbackAvailable />);
    expect(ready).toContain('href="#restaurant-feedback"');
    expect(ready).not.toContain('does not verify payment or award loyalty stamps');
    expect(renderToStaticMarkup(<CustomerOrderStatusContent status={status} />)).not.toContain('#restaurant-feedback');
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


describe('post-dining feedback handoff',()=>{
  const closed = { session_id:'same',session_status:'closed',estimated_total:450,batches:[
    {id:'batch',status:'served',lines:[{id:'line',quantity:1,name:'Private previous dish'}]},
  ] } as CustomerTableOrder;
  it('shows a generic closure, without amounts or order details, only for the observed served visit',()=>{
    const status=currentCustomerOrderStatus(closed,'same');
    const html=renderToStaticMarkup(<CustomerOrderStatusContent status={status} feedbackAvailable />);
    expect(status).toEqual({ kind:'closed-visit' });
    expect(html).toContain('Your table visit has closed');
    expect(html).not.toContain('does not verify payment or award loyalty stamps');
    expect(html).toContain('href="#restaurant-feedback"');
    expect(html).not.toContain('Private previous dish');
    expect(html).not.toContain('450');
  });
  it('recognizes a served receipt in the same visit even when the tracker was never opened', () => {
    const receipt = { sessionId: 'same', batchIds: ['earlier-batch', 'batch'] };
    expect(currentCustomerOrderStatus(closed, null, receipt)).toEqual({ kind: 'closed-visit' });
    expect(currentCustomerOrderStatus(closed, null, { ...receipt, sessionId: 'different' })).toEqual({ kind: 'empty' });
    expect(currentCustomerOrderStatus(closed, null, { ...receipt, batchIds: ['unrelated'] })).toEqual({ kind: 'empty' });
    const cancelled = { ...closed.batches[0], id: 'earlier-batch', status: 'cancelled' as const };
    expect(currentCustomerOrderStatus({ ...closed, batches: [...closed.batches, cancelled] }, null,
      { ...receipt, batchIds: ['earlier-batch'] })).toEqual({ kind: 'empty' });
    expect(currentCustomerOrderStatus(null, null, receipt)).toEqual({ kind: 'empty' });
  });
  it('keeps earlier or unserved visits hidden and suppresses feedback links when disabled',()=>{
    expect(currentCustomerOrderStatus(closed,'different')).toEqual({kind:'empty'});
    expect(currentCustomerOrderStatus({...closed,batches:closed.batches.map(b=>({...b,status:'cancelled'}))},'same')).toEqual({kind:'empty'});
    const html=renderToStaticMarkup(<CustomerOrderStatusContent status={currentCustomerOrderStatus(closed,'same')} />);
    expect(html).not.toContain('href=');
  });
});

describe('last confirmed status rendering', () => {
  it('labels a retained table order as last confirmed only after a failed refresh', () => {
    const order = { session_status: 'open', estimated_total: 130, batches: [
      { id: 'batch', batch_no: 1, status: 'confirmed', estimated_total: 130, lines: [{ id: 'line', quantity: 1, name: 'QA dish' }] },
    ] } as CustomerTableOrder;
    const status = currentCustomerOrderStatus(order);
    const previous = renderToStaticMarkup(<CustomerOrderStatusContent status={status} refreshFailed />);
    expect(previous).toContain('Showing the last confirmed status');
    expect(previous).toContain('QA dish');
    expect(renderToStaticMarkup(<CustomerOrderStatusContent status={status} />)).not.toContain('last confirmed status');
  });

  it('labels a confirmed closure during recovery without resurrecting previous order details', () => {
    const html = renderToStaticMarkup(<CustomerOrderStatusContent status={{ kind: 'closed-visit' }} refreshFailed refreshing />);
    expect(html).toContain('Refreshing your table order. Showing the last confirmed status');
    expect(html).toContain('Your table visit has closed');
    expect(html).not.toContain('Estimated total');
    expect(html.match(/role="status"/g)).toHaveLength(1);
  });

  it('does not claim to have confirmed data when the first request failed', () => {
    const errored = renderToStaticMarkup(<CustomerOrderStatusContent status={{ kind: 'error' }} refreshFailed />);
    const retrying = renderToStaticMarkup(<CustomerOrderStatusContent status={{ kind: 'error' }} refreshFailed refreshing />);
    expect(errored).toContain('Try refreshing');
    expect(retrying).toContain('Checking your table order');
    for (const html of [errored, retrying]) expect(html).not.toMatch(/last confirmed|No current order/);
  });
});

it('shows a canceled batch’s reason in the standalone table panel', () => {
  const at = '2026-12-19T00:00:00Z';
  const order: CustomerTableOrder = {
    session_id: 'visit', table_key: '1', session_status: 'open', opened_at: at, currency: 'PKR', estimated_total: 0,
    batches: [{
      id: 'batch', session_id: 'visit', table_key: '1', batch_no: 1, status: 'cancelled', created_at: at,
      confirmed_at: null, served_at: null, cancelled_at: at, currency: 'PKR', estimated_total: 0,
      cancellation_reason: 'Dish sold out', lines: [],
    }],
  };
  const html = renderToStaticMarkup(<CustomerOrderStatusContent status={currentCustomerOrderStatus(order)} />);
  expect(html).toContain('Cancelled');
  expect(html).toContain('Cancellation reason: Dish sold out');
});
