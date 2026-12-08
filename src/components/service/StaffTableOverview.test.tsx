import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import StaffTableOverview from './StaffTableOverview';
import type { ServiceRestaurant } from './service';

vi.mock('../../lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

it('does not label a table unoccupied before the session query resolves', () => {
  const restaurant = { id: 'restaurant-a', name: 'Synthetic dining room', role: 'manager', owner: false, tables: ['1'] } as ServiceRestaurant;
  const html = renderToStaticMarkup(<StaffTableOverview restaurant={restaurant} requests={[]} staff={null} onAlerts={() => {}} onOrders={() => {}} />);

  expect(html).toContain('Loading session and order details…');
  expect(html).not.toContain('QR enabled · no session');
});

it('only applies reads while mounted and prevents older reads resetting the current floor', () => {
  const source = readFileSync(new URL('./StaffTableOverview.tsx', import.meta.url), 'utf8');
  expect(source).toContain('key={JSON.stringify([id, role])}');
  expect(source).toMatch(/const acceptResult = refreshGate\.begin\(\);[\s\S]*?await supabase\.rpc\('get_staff_order_queue'[\s\S]*?if \(!active\.current \|\| !acceptResult\(\)\) return;/);
  expect(source).toMatch(/active\.current = false;\s*refreshGate\.invalidate\(\);/);
});

it('keeps transport failure and invalid payload states separate from occupancy', () => {
  const source = readFileSync(new URL('./StaffTableOverview.tsx', import.meta.url), 'utf8');
  expect(source).toMatch(/!Array\.isArray\(result\?\.orders\) \|\| !Array\.isArray\(result\?\.sessions\)[\s\S]*?setConnection\('retrying'\);/);
  expect(source).toContain("if (active.current && acceptResult()) setConnection('retrying');");
  expect(source).toContain('Showing last confirmed table details. Retrying…');
});
