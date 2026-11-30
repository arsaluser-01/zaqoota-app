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
