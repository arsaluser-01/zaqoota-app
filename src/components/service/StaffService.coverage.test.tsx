// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import StaffService from './StaffService';

const { rpc, channel } = vi.hoisted(() => ({
  rpc: vi.fn(),
  channel: { on: vi.fn(), subscribe: vi.fn() },
}));
vi.mock('../../lib/supabase', () => ({
  supabase: { rpc, channel: () => channel, removeChannel: async () => {} },
  getPosterUrl: () => null,
}));

afterEach(() => {
  rpc.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each(['manager', 'owner'] as const)('opens the %s assignment screen on the uncovered table after a reconnect', async role => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  channel.on.mockReturnValue(channel);
  channel.subscribe.mockImplementation(() => channel);
  let roster = 'covered';
  const tables = ['1', '7'];
  const snapshot = { sessions: [{ id: 'visit-7', table_key: '7', status: 'open', opened_at: new Date().toISOString(), estimated_total: 150 }],
    orders: [{ id: 'batch-7', table_key: '7', session_id: 'visit-7', batch_no: 1, status: 'submitted',
      created_at: new Date().toISOString(), estimated_total: 150, lines: [] }] };
  rpc.mockImplementation((name: string) => {
    let data: unknown = null;
    let error: { code: string } | null = null;
    if (name === 'service_restaurants') data = [{ id: 'fixture', name: 'Fixture', tables, role, owner: role === 'owner', display_name: 'Supervisor' }];
    else if (name === 'foodlantern_manager_floor_roster') {
      if (roster === 'retrying') error = { code: '500' };
      else data = { tables, staff: [
        { id: 'waiter-a', role: 'waiter', email: 'a@example.invalid', display_name: 'Waiter A', tables: ['7'],
          coverage_tables: ['7'], availability: roster === 'covered' ? 'available' : 'break', open_requests: 0 },
        { id: 'waiter-b', role: 'waiter', email: 'b@example.invalid', display_name: 'Waiter B', tables: [], coverage_tables: [], availability: 'off_shift', open_requests: 0 },
      ] };
    } else if (name === 'get_staff_order_queue' || name === 'foodlantern_staff_order_queue') data = snapshot;
    else if (name === 'service_queue') data = [];
    else if (name === 'foodlantern_floor_mode') data = { mode: 'fixed' };
    const response = Promise.resolve({ data, error });
    return Object.assign(response, { abortSignal: () => response });
  });

  const ui = document.body.appendChild(document.createElement('div'));
  const root = createRoot(ui);
  const openAssignment = () => [...ui.querySelectorAll('button')].find(button => button.textContent === 'Review table assignment');
  try {
    await act(async () => root.render(<StaffService userId="supervisor" onLogout={() => {}} />));
    expect(ui.textContent).toContain('Waiter A');
    expect(openAssignment()).toBeUndefined();

    roster = 'retrying';
    await act(async () => window.dispatchEvent(new Event('online')));
    expect(ui.textContent).toContain('Order coverage could not be confirmed');
    expect(ui.textContent).not.toContain('New order needs staff coverage');

    roster = 'break';
    await act(async () => window.dispatchEvent(new Event('online')));
    expect(ui.textContent).toContain('New order needs staff coverage');
    expect(openAssignment()?.closest('article')?.querySelector('h3')?.textContent).toBe('7');
    await act(async () => openAssignment()?.click());
    const select = [...ui.querySelectorAll('label')].find(label => label.firstElementChild?.textContent === 'Table')?.querySelector('select');
    expect(select?.value).toBe('7');
    expect(document.activeElement?.id).toBe('manager-operations');
    expect(rpc.mock.calls.some(([name]) => name === 'service_reassign_table')).toBe(false);
  } finally {
    await act(async () => root.unmount());
    ui.remove();
  }
});
