import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { WorkspaceNavigation } from './StaffService';

vi.mock('../../lib/supabase', () => ({ supabase: null }));

it('gives waiters a compact phone bottom bar without manager or owner destinations', () => {
  const html = renderToStaticMarkup(<WorkspaceNavigation role="waiter" owner={false} view="tables" pendingCount={2} onChange={() => {}} />);

  expect(html).toContain('fixed inset-x-0 bottom-0');
  expect(html).toContain('My tables');
  expect(html).toContain('My shift');
  expect(html).toContain('Alerts');
  expect(html).not.toContain('Team');
  expect(html).not.toContain('Settings');
});

it('keeps team assignment for managers and settings restricted to owners', () => {
  const manager = renderToStaticMarkup(<WorkspaceNavigation role="manager" owner={false} view="tables" pendingCount={0} onChange={() => {}} />);
  const owner = renderToStaticMarkup(<WorkspaceNavigation role="owner" owner={true} view="tables" pendingCount={0} onChange={() => {}} />);

  expect(manager).toContain('Team');
  expect(manager).not.toContain('Settings');
  expect(owner).toContain('Team');
  expect(owner).toContain('Settings');
});
