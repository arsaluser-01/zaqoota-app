import type { TableOrderBatch } from '../../lib/tableOrders';
import type { ServiceRequest } from './service';

export function forStaffTable<T extends { table_key: string }>(rows: readonly T[], table: string): readonly T[] {
  return table ? rows.filter(row => row.table_key === table) : rows;
}

export function staffSessionGroups<S extends { id: string; table_key: string; status: 'open' | 'closed' }, O extends { session_id: string; batch_no: number }>(
  sessions: readonly S[], orders: readonly O[], table: string,
) {
  const bySession = new Map(forStaffTable(sessions, table).map(session => [session.id, { session, orders: [] as O[] }]));
  for (const order of orders) bySession.get(order.session_id)?.orders.push(order);
  const groups = [...bySession.values()];
  for (const group of groups) group.orders.sort((a, b) => a.batch_no - b.batch_no);
  return { active: groups.filter(group => group.session.status === 'open'), history: groups.filter(group => group.session.status === 'closed') };
}

export function scopedStaffOrderTable(tables: readonly string[], tableScope: string, currentTable: string) {
  return tableScope ? (tables.includes(tableScope) ? tableScope : '') : currentTable;
}

export const staffRequestStatus = {
  pending: 'Needs acceptance',
  accepted: 'Accepted · in progress',
  completed: 'Completed',
  expired: 'Expired',
} satisfies Record<ServiceRequest['status'], string>;

export const staffOrderStatus = {
  submitted: 'Waiting for confirmation',
  confirmed: 'Confirmed · waiting to serve',
  served: 'Served',
  cancelled: 'Cancelled',
} satisfies Record<TableOrderBatch['status'], string>;

export function submittedOrderCoverage(
  orders: readonly Pick<TableOrderBatch, 'status'>[], current: boolean, covered: boolean,
): 'unknown' | 'uncovered' | null {
  if (!orders.some(order => order.status === 'submitted')) return null;
  return !current ? 'unknown' : covered ? null : 'uncovered';
}

export function pickManagerAssignmentTable(tables: readonly string[], current: string, initialTable: string) {
  if (tables.includes(current)) return current;
  return initialTable ? '' : tables[0] ?? '';
}
