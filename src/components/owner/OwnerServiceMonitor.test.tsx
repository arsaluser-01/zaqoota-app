import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { OwnerServiceMonitor } from './OwnerServiceMonitor';
import { summarizeOwnerService } from './ownerServiceMonitorData';
import { resolveOwnerDashboardTab } from '../../lib/ownerDashboardTab';
import StaffTableOverview from '../service/StaffTableOverview';

vi.mock('../../lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

describe('owner Service Monitor and Staff Table-wise', () => {
  it('counts live visits, only submitted tickets in scope, oldest wait and open requests', () => {
    const request = { id: 'water', table_key: '2', kind: 'water', status: 'pending',
      created_at: '2026-12-15T11:00:00Z', accepted_at: null, completed_at: null, accepted_by: null };
    const oldest = '2026-12-15T11:00:00Z';
    const snapshot = summarizeOwnerService(
      [{ id: 'visit', table_key: '1', status: 'open' }, { id: 'closed', table_key: '2', status: 'closed' }],
      [
        { status: 'submitted', session_id: 'visit', table_key: '1', batch_no: 2, created_at: '2026-12-15T12:00:00Z' },
        { status: 'submitted', session_id: 'visit', table_key: '1', batch_no: 1, created_at: oldest },
        { status: 'submitted', session_id: 'visit', table_key: '99', batch_no: 1, created_at: oldest },
        { status: 'submitted', session_id: 'closed', table_key: '2', batch_no: 1, created_at: oldest },
        { status: 'served', session_id: 'visit', table_key: '1', batch_no: 4, created_at: oldest },
      ],
      [request, request, { ...request, id: 'completed', status: 'completed' }],
    );
    expect(snapshot).toMatchObject({ openTables: 1, incoming: 2, oldest, pending: 1, requestLimitReached: false });
    expect(snapshot.rows.map(row => [row.table, row.open])).toEqual([['1', true], ['2', false]]);
    expect(summarizeOwnerService([], [], Array(250).fill(request))).toMatchObject({ pending: 1, requestLimitReached: true });
    expect(summarizeOwnerService([], [], [])).toMatchObject({ rows: [], openTables: 0, incoming: 0, pending: 0 });
  });

  it('separates QR inventory, live stages, bill alerts and unknown ticket times', () => {
    const created_at = '2026-12-15T10:44:00Z';
    const orders = [
      { id: 'one', batch_no: 1, session_id: 'visit', table_key: '1', status: 'submitted', created_at, lines: [{ name: 'Chicken karahi', quantity: 2 }] },
      { id: 'two', batch_no: 2, session_id: 'visit', table_key: '1', status: 'confirmed', created_at },
      { id: 'three', batch_no: 3, session_id: 'visit', table_key: '1', status: 'served', created_at },
    ];
    const sessions = [{ id: 'visit', table_key: '1', status: 'open', bill_state: 'needs_review' }];
    const snapshot = summarizeOwnerService(sessions, orders, [], ['1', '2', '2']);
    expect(snapshot).toMatchObject({ configuredCount: 2, openTables: 1, incoming: 1, toServe: 1, oldest: created_at });
    expect(snapshot.rows[0]).toMatchObject({ bills: [{ label: 'Bill needs review' }], tickets: [
      { status: 'submitted', items: [{ name: 'Chicken karahi', quantity: 2 }] },
      { status: 'confirmed', items: null }, { status: 'served' },
    ] });
    expect(snapshot.rows[1]).toMatchObject({ table: '2', configured: true, open: false });
    expect(summarizeOwnerService(sessions, [{ ...orders[0], created_at: 'invalid' }], []).oldest).toBeUndefined();
  });

  it('shows known bill status without flagging paid or issued bills for attention', () => {
    const sessions = ['issued', 'paid', 'requested'].map((bill_state, index) => ({
      id: String(index), table_key: String(index + 1), status: 'open', bill_state,
    }));
    const snapshot = summarizeOwnerService(sessions, [], []);
    expect(snapshot.rows.flatMap(row => row.bills)).toMatchObject([
      { label: 'Bill issued', needsAttention: false },
      { label: 'Payment recorded', needsAttention: false },
      { label: 'Bill requested', needsAttention: true },
    ]);
  });

  it('keeps the owner entry gated and renders a scoped read-only monitor', () => {
    const noAccess = { canManageOrdering: false, canImportMenu: false, canManageRecommendations: false };
    expect(resolveOwnerDashboardTab('service-monitor', noAccess)).toBe('overview');
    expect(resolveOwnerDashboardTab('service-monitor', { ...noAccess, canManageOrdering: true })).toBe('service-monitor');
    const dashboard = readFileSync(new URL('./OwnerDashboard.tsx', import.meta.url), 'utf8');
    expect(dashboard).toMatch(/activeOwnerTab === 'service-monitor' && activeRestaurant && canManageOrdering[\s\S]*?<OwnerServiceMonitor key=\{activeRestaurant.id\}/);
    const source = readFileSync(new URL('./OwnerServiceMonitor.tsx', import.meta.url), 'utf8');
    expect([...source.matchAll(/client\.rpc\('([^']+)'/g)].map(match => match[1])).toEqual(['foodlantern_staff_order_queue', 'get_staff_order_queue', 'service_queue', 'service_restaurants', 'foodlantern_manager_floor_roster']);
    expect(source).toContain("client.rpc('foodlantern_manager_floor_roster', args).abortSignal(signal)");
    expect(source).toContain('p_restaurant: restaurantId');
    expect(source).toContain(".eq('restaurant_id', restaurantId).eq('user_id', user.id)");
    expect(source).toContain('const stillOwner = await checkOwner(userId)');
    expect(source).toContain("current.error?.code === 'PGRST202'");
    expect(source).toContain('inFlight?.abort()');
    expect(source).toContain("setView({ status: 'denied' })");
    expect(source).toContain("...previous, status: 'error'");
    const html = renderToStaticMarkup(<OwnerServiceMonitor restaurantId="a/b" restaurantName="Arsal Staging" />);
    expect(html).toContain('/staff?restaurant=a%2Fb');
    expect(html).toContain('Loading service activity');
    expect(html).not.toContain('Confirm order');
  });

  it('shows every authorized table once, without floor metrics or workload', () => {
    const html = renderToStaticMarkup(<StaffTableOverview restaurant={{ id: 'r', name: 'Venue', role: 'waiter', owner: false, tables: ['1', '2', '1'] }}
      data={{ sessions: [{ id: 's', table_key: '1', status: 'open', opened_at: '', estimated_total: 0 }], orders: [] }}
      requests={[]} connectionLabel="Live" renderTickets={table => table === '1' ? <p>Ticket fixture</p> : null}
      onAlerts={() => {}} onOrders={() => {}} />);
    expect(html.match(/aria-label="Table 1"/g)).toHaveLength(1);
    expect(html).toContain('Table 2');
    expect(html).toContain('Active visit');
    expect(html).toContain('QR enabled · no active visit');
    expect(html).toContain('aria-label="View Table 1 details"');
    expect(html).not.toContain('Ticket fixture');
    expect(html).not.toMatch(/Team workload|Floor overview/);
  });
});
