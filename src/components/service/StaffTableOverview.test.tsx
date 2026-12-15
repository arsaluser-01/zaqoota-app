import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import StaffTableOverview from './StaffTableOverview';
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
  expect(source).toMatch(/const acceptResult = refreshGate\.begin\(\);[\s\S]*?await supabase\.rpc\('get_staff_order_queue'[\s\S]*?if \(!active\.current \|\| !acceptResult\(\)\) return;/);
  expect(source).toMatch(/active\.current = false;\s*refreshGate\.invalidate\(\);/);
});

it('keeps invalid payloads out of the shared floor snapshot', () => {
  const source = readFileSync(new URL('./StaffOrderQueue.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/!Array\.isArray\(data\?\.orders\) \|\| !Array\.isArray\(data\?\.sessions\)[\s\S]*?setCanRetry\(true\);[\s\S]*?return;/);
  expect(source).toContain('overview.renderTables(queue, connection, renderTickets)');
});

it('mounts selected table details after, not inside, the compact card grid and returns focus', () => {
  const source = readFileSync(new URL('./StaffTableOverview.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/tables\.map\(table[\s\S]*?<\/div>\s*<section id=\{detailId\}[\s\S]*?renderTickets\(activeTable\)/);
  expect(source).toContain('tables.includes(selected) && visits.has(selected)');
  expect(source).toContain('opener.current?.isConnected');
  expect(source).toContain('data-work-focus-anchor');
});

it('keeps checkout, history and ticket actions accessible through the selected visit', () => {
  const source = readFileSync(new URL('./StaffOrderQueue.tsx', import.meta.url), 'utf8');
  expect(source).toContain('selectTableVisits(queue, overview.tables, table)');
  expect(source).toContain('aria-label="Active tickets"');
  expect(source).toContain('aria-label="Order history"');
  expect(source).toContain('aria-label="Visit checkout"');
  expect(source).toContain('orderHistory.map(order => renderHistoryOrder');
  expect(source).toContain('visits.history.some(({ session }) => session.id === openBill)');
  expect(source).toContain("isSupervisor ? 'close_table_order_session' : 'foodlantern_waiter_close_visit'");
  expect(source).toContain('attest={isSupervisor} canIssue={!hasOpenOrders}');
});
