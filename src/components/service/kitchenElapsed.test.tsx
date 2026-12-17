import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { kitchenElapsed } from './kitchenElapsed';
import StaffTableOverview from './StaffTableOverview';

const created_at = '2026-12-15T12:00:00Z';
const start = Date.parse(created_at);
const order = { created_at, confirmed_at: null, served_at: null, cancelled_at: null, status: 'submitted' as const };

it('formats a progressing mm:ss timer with urgency tones at the reference thresholds', () => {
  expect(kitchenElapsed(order, start + 359000)).toMatchObject({ text: '05:59', tone: 'fresh' });
  expect(kitchenElapsed(order, start + 360000)).toMatchObject({ text: '06:00', tone: 'watch' });
  expect(kitchenElapsed(order, start + 721000)).toMatchObject({ text: '12:01', tone: 'late' });
});

it('uses actual completion time and does not fabricate absent or invalid times', () => {
  expect(kitchenElapsed({ ...order, status: 'served', confirmed_at: '2026-12-15T12:00:10Z', served_at: '2026-12-15T12:09:10Z' }, start + 900000))
    .toEqual({ text: '09:00', tone: 'finished', label: 'From confirmed to served' });
  expect(kitchenElapsed({ ...order, status: 'served' }, start + 900000)).toBeNull();
  expect(kitchenElapsed({ ...order, created_at: '' }, start + 900000)).toBeNull();
  expect(kitchenElapsed(order, start - 1000)).toBeNull();
});

it('keeps one card per table and defers mounting orders until a table is selected', () => {
  const html = renderToStaticMarkup(<StaffTableOverview restaurant={{
    id: 'venue', name: 'Fixture', role: 'waiter', owner: false, tables: ['1', '2', '1'],
  }} requests={[]} connectionLabel="Live"
    data={{ sessions: [{ id: 'visit', table_key: '1', status: 'open', opened_at: created_at, estimated_total: 0 }],
      orders: [
        { ...order, id: 'a', session_id: 'visit', table_key: '1', batch_no: 1, confirmed_at: null,
          cancellation_reason: null, currency: 'PKR', estimated_total: 0, lines: [] },
        { ...order, id: 'b', session_id: 'visit', table_key: '1', batch_no: 2, confirmed_at: created_at,
          status: 'confirmed', cancellation_reason: null, currency: 'PKR', estimated_total: 0, lines: [] },
      ] }}
    renderTickets={table => <><button>Confirm ticket {table}</button><button>Serve ticket {table}</button></>}
    onAlerts={() => {}} onOrders={() => {}} />);
  expect(html.match(/aria-label="Table 1"/g)).toHaveLength(1);
  expect(html.match(/aria-label="Table 2"/g)).toHaveLength(1);
  expect(html).toContain('1 to confirm');
  expect(html).toContain('1 to serve');
  expect(html).toContain('aria-label="View Table 1 details"');
  expect(html).not.toContain('aria-label="View Table 2 details"');
  expect(html).not.toMatch(/Confirm ticket|Serve ticket|<details/);
  expect(html).not.toContain('Switch table');
});
