import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { WorkspaceNavigation } from './StaffService';

vi.mock('../../lib/supabase', () => ({ supabase: null }));

it('gives waiters a compact phone bottom bar without manager or owner destinations', () => {
  const html = renderToStaticMarkup(<WorkspaceNavigation role="waiter" owner={false} view="tables" pendingCount={2} onChange={() => {}} />);

  expect(html).toContain('fixed inset-x-0 bottom-0');
  expect(html).toContain('Live Tickets');
  expect(html).toContain('My shift');
  expect(html).toContain('Alerts');
  expect(html).not.toContain('Team');
  expect(html).toContain('Settings');
});

it('gives managers and owners Settings without a waiter Team screen', () => {
  const manager = renderToStaticMarkup(<WorkspaceNavigation role="manager" owner={false} view="tables" pendingCount={0} onChange={() => {}} />);
  const owner = renderToStaticMarkup(<WorkspaceNavigation role="owner" owner={true} view="tables" pendingCount={0} onChange={() => {}} />);

  expect(manager).not.toContain('Team');
  expect(manager).toContain('Settings');
  expect(owner).not.toContain('Team');
  expect(owner).toContain('Settings');
});

it.each([
  ['manager', false, 5],
  ['owner', true, 5],
] as const)('shows %s the order count and its complete phone navigation', (role, owner, columns) => {
  const html = renderToStaticMarkup(<WorkspaceNavigation role={role} owner={owner} view="orders" pendingCount={1} newOrderCount={3} onChange={() => {}} />);

  expect(html).toContain('fixed inset-x-0 bottom-0');
  expect(html).toContain('grid-cols-' + columns);
  expect(html).toContain('Live Tickets, 3 new orders to confirm');
  expect(html).toContain('Alerts');
  expect(html).not.toContain('Team');
  expect(html).toContain('Loyalty');
  expect(html).toContain('Settings');
  expect(html).toContain('>Orders</span>');
  expect(html).not.toContain('My shift');
});

it('invites managers only, keeps alert times and offers no waiter assignment', () => {
  const source = readFileSync(new URL('./StaffService.tsx', import.meta.url), 'utf8');

  expect(source.match(/'service_make_invite', \{[^}]*\}/g)).toEqual(["'service_make_invite', { p_role: 'manager' }"]);
  expect(source).toContain("'service_set_escalation_rules'");
  expect(source).not.toMatch(/service_dispatch_request|service_reassign_table|service_assign_unoccupied_table/);
});
