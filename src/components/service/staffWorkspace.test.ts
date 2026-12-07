import { describe, expect, it } from 'vitest';
import { forStaffTable, scopedStaffOrderTable, staffOrderStatus, staffRequestStatus, staffSessionGroups } from './staffWorkspace';

describe('table-scoped staff workspace', () => {
  const sessions = [
    { id: 'open-1', table_key: '1', status: 'open' },
    { id: 'open-10', table_key: '10', status: 'open' },
    { id: 'old-1', table_key: '1', status: 'closed' },
  ] as const;
  const orders = [
    { session_id: 'open-1', batch_no: 2 },
    { session_id: 'open-10', batch_no: 1 },
    { session_id: 'old-1', batch_no: 3 },
    { session_id: 'orphan', batch_no: 1 },
    { session_id: 'open-1', batch_no: 1 },
  ] as const;

  it('shows only the exact selected table and groups its batches by session without mutating the input', () => {
    const result = staffSessionGroups(sessions, orders, '1');
    expect(result.active.map(group => group.session.id)).toEqual(['open-1']);
    expect(result.active[0].orders.map(order => order.batch_no)).toEqual([1, 2]);
    expect(result.history.map(group => group.session.id)).toEqual(['old-1']);
    expect(result.history[0].orders.map(order => order.batch_no)).toEqual([3]);
    expect(orders[0].batch_no).toBe(2);
  });

  it('shows all returned tables only when the scope is explicitly cleared', () => {
    expect(staffSessionGroups(sessions, orders, '').active.map(group => group.session.id)).toEqual(['open-1', 'open-10']);
    expect(staffSessionGroups(sessions, orders, 'missing')).toEqual({ active: [], history: [] });
  });

  it('filters pending, accepted and completed service requests to the same exact table', () => {
    const requests = [{ table_key: '1', status: 'pending' }, { table_key: '10', status: 'accepted' }, { table_key: '1', status: 'completed' }];
    expect(forStaffTable(requests, '1').map(row => row.status)).toEqual(['pending', 'completed']);
    expect(forStaffTable(requests, '')).toEqual(requests);
  });

  it('pins the draft destination to the scoped table, not the default or previous table', () => {
    expect(scopedStaffOrderTable(['10', '1'], '1', '10')).toBe('1');
    expect(scopedStaffOrderTable(['10'], '1', '10')).toBe('');
    expect(scopedStaffOrderTable([], '1', '1')).toBe('');
    expect(scopedStaffOrderTable(['10', '1'], '', '10')).toBe('10');
  });

  it('names the next action for pending tasks and distinguishes completed and cancelled work', () => {
    expect(staffOrderStatus.submitted).toBe('Waiting for confirmation');
    expect(staffOrderStatus.confirmed).toBe('Confirmed · waiting to serve');
    expect(staffOrderStatus.served).not.toBe(staffOrderStatus.cancelled);
    expect(staffRequestStatus).toEqual({ pending: 'Needs acceptance', accepted: 'Accepted · in progress', completed: 'Completed', expired: 'Expired' });
  });
});
