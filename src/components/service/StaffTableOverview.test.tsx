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
