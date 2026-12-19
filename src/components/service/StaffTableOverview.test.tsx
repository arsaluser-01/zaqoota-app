import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import StaffTableOverview from './StaffTableOverview';
import { StaffOrderFeedStatus, staffWorkspaceTitle } from './StaffService';
import { staffBillAttention } from './StaffOrderQueue';
import type { ServiceRestaurant } from './service';

vi.mock('../../lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

it('does not label a table unoccupied before the session query resolves', () => {
  const restaurant = { id: 'restaurant-a', name: 'Synthetic dining room', role: 'manager', owner: false, tables: ['1'] } as ServiceRestaurant;
  const html = renderToStaticMarkup(<StaffTableOverview restaurant={restaurant} requests={[]} data={null} connectionLabel="Loading session and order details…" renderTickets={() => null} onAlerts={() => {}} onOrders={() => {}} />);

  expect(html).toContain('Loading session and order details…');
  expect(html).toContain('Visit status unavailable');
  expect(html).not.toContain('QR enabled · no active visit');
});

it('applies shared queue reads only while mounted and ignores superseded results', () => {
  const source = readFileSync(new URL('./StaffOrderQueue.tsx', import.meta.url), 'utf8');
  expect(source).toContain('key={JSON.stringify([props.restaurant, props.role])}');
  expect(source).toMatch(/const acceptResult = refreshGate\.begin\(\);[\s\S]*?await withTableConnectionDeadline\([\s\S]*?client\.rpc\('get_staff_order_queue', args\)\.abortSignal\(signal\)[\s\S]*?request\.signal, 10000\);[\s\S]*?if \(!active\.current \|\| !acceptResult\(\)\) return;/);
  expect(source).toMatch(/active\.current = false;\s*currentRead\.current\?\.abort\(\);\s*refreshGate\.invalidate\(\);/);
});

it('keeps invalid payloads out of the shared floor snapshot', () => {
  const source = readFileSync(new URL('./StaffOrderQueue.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/!Array\.isArray\(data\?\.orders\) \|\| !Array\.isArray\(data\?\.sessions\)[\s\S]*?setCanRetry\(true\);[\s\S]*?return;/);
  expect(source).toContain('overview.renderTables(queue, connection, renderTickets)');
});

it('replaces the grid with one selected table and keeps the table switch nearby', () => {
  const restaurant = { id: 'a', name: 'Synthetic dining room', role: 'manager', owner: false, tables: ['1','2'] } as ServiceRestaurant;
  const html = renderToStaticMarkup(<StaffTableOverview restaurant={restaurant} requests={[]} data={{orders:[],sessions:[]}}
    selected="2" connectionLabel="Refreshing automatically" renderTickets={table => <p>Tickets for {table}</p>} onAlerts={() => {}} onOrders={() => {}} />);
  expect(html).toContain('All tables');
  expect(html).toContain('Switch table');
  expect(html).toContain('Tickets for 2');
  expect(html).not.toContain('View Table 1 details');
  expect(html).not.toContain('Tickets for 1');
});

it('only surfaces unresolved bills on open visits, with one entry per table', () => {
  expect(staffBillAttention([
    {table_key:'1',status:'open',bill_state:'requested'},
    {table_key:'1',status:'open',bill_state:'needs_review'},
    {table_key:'2',status:'closed',bill_state:'requested'},
    {table_key:'3',status:'open',bill_state:'available'},
    {table_key:'4',status:'open',bill_state:'requested'},
  ])).toEqual([{table:'1',status:'needs_review'},{table:'4',status:'requested'}]);
});

it('keeps checkout, history and ticket actions accessible through the selected visit', () => {
  const source = readFileSync(new URL('./StaffOrderQueue.tsx', import.meta.url), 'utf8');
  expect(source).toContain('selectTableVisits(queue, overview.tables, table)');
  expect(source).toContain('aria-label="Active tickets"');
  expect(source).toContain('aria-label="Order history"');
  expect(source).toContain('aria-label="Visit checkout"');
  expect(source).toContain('orderHistory.map(order => renderHistoryOrder');
  expect(source).toContain('visits.history.some(({ session }) => session.id === openBill)');
  expect(source).toMatch(/isSupervisor\s*\? \(cancelledVisit \? 'foodlantern_close_cancelled_visit' : 'close_table_order_session'\)\s*: 'foodlantern_waiter_close_visit'/);
  expect(source).toContain('Close visit without payment');
  expect(source).toContain('closeSession(session, true)');
  expect(source).toContain('attest={isSupervisor} canIssue={!hasOpenOrders}');
});

it('does not show a false clear on Alerts when the order feed is not ready', () => {
  const render = (health: Parameters<typeof StaffOrderFeedStatus>[0]['health']) =>
    renderToStaticMarkup(<StaffOrderFeedStatus health={health} onRetry={() => {}} />);
  expect(render('loading')).toContain('Checking new orders and bill requests');
  expect(render('retrying')).toContain('New orders or bill requests may be waiting');
  expect(render('retrying')).toContain('Retry order and checkout alerts');
  expect(render('denied')).toContain('restaurant access could not be confirmed');
  expect(render('ready')).toBe('');
});

it('uses the correct heading for each staff navigation destination', () => {
  expect(staffWorkspaceTitle('team')).toBe('Team');
  expect(staffWorkspaceTitle('shift')).toBe('My shift');
  expect(staffWorkspaceTitle('loyalty')).toBe('Loyalty');
  expect(staffWorkspaceTitle('requests')).toBe('Alerts');
});
