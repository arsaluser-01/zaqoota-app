import { describe, expect, it, vi } from 'vitest';
import { classifyWaiterOrderRows } from './StaffOrderQueue';
vi.mock('../../lib/supabase', () => ({ supabase: null, getPosterUrl: () => null }));

const orders = [
  { id: '1', status: 'confirmed' },
  { id: '2', status: 'submitted' },
  { id: '3', status: 'submitted' },
  { id: '4', status: 'served' },
  { id: '5', status: 'cancelled' },
] as const;

describe('compact waiter order rows', () => {
  it('keeps separate customer submissions visible and orders new work first without altering the originals', () => {
    const { toConfirm, toServe, orderHistory } = classifyWaiterOrderRows(orders, 'open');
    expect([...toConfirm, ...toServe, ...orderHistory].map(order => order.id)).toEqual(['2', '3', '1', '4', '5']);
    expect(orders[0]).toBe(toServe[0]);
  });

  it('moves only the changed order and treats closed sessions as read-only', () => {
    const latest = orders.map(order => order.id === '2' ? { ...order, status: 'served' as const } : order);
    expect(classifyWaiterOrderRows(latest, 'open').toConfirm.map(order => order.id)).toEqual(['3']);
    expect(classifyWaiterOrderRows(latest, 'open').orderHistory.map(order => order.id)).toEqual(['2', '4', '5']);
    expect(classifyWaiterOrderRows(latest, 'closed')).toEqual({ toConfirm: [], toServe: [], orderHistory: latest });
  });
});
