import { describe, expect, it } from 'vitest';
import { summarizeStaffNewOrders } from './staffNewOrders';

const sessions = [
  { id: 'old', table_key: '1', status: 'closed' },
  { id: 'current', table_key: '1', status: 'open' },
  { id: 'shared-claim', table_key: '2', status: 'open' },
] as const;

describe('waiter new-order attention', () => {
  it('counts distinct submitted orders in visible open sessions, not tables or service requests', () => {
    const orders = [
      { id: 'a', session_id: 'current', status: 'submitted' },
      { id: 'b', session_id: 'current', status: 'submitted' },
      { id: 'b', session_id: 'current', status: 'submitted' },
      { id: 'c', session_id: 'shared-claim', status: 'submitted' },
      { id: 'd', session_id: 'old', status: 'submitted' },
      { id: 'e', session_id: 'absent', status: 'submitted' },
      { id: 'f', session_id: 'current', status: 'confirmed' },
      { id: 'g', session_id: 'current', status: 'served' },
      { id: 'h', session_id: 'current', status: 'cancelled' },
    ] as const;
    expect(summarizeStaffNewOrders(sessions, orders)).toEqual([{ table: '1', count: 2 }, { table: '2', count: 1 }]);
  });

  it('clears once the last submitted order is confirmed even if serving remains', () => {
    expect(summarizeStaffNewOrders(sessions, [{ id: 'a', session_id: 'current', status: 'confirmed' }])).toEqual([]);
  });
});
