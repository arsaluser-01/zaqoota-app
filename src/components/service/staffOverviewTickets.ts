import { staffSessionGroups } from './staffWorkspace';
import type { TableOrderBatch } from '../../lib/tableOrders';
type Session = { id: string; table_key: string; status: 'open' | 'closed'; opened_at: string; estimated_total: number };
export function selectOverviewTickets(
  queue: { orders: TableOrderBatch[]; sessions: Session[] } | null,
  tables: readonly string[],
  table = '',
) {
  if (!queue) return [];
  const allowed = new Set(tables);
  return staffSessionGroups(queue.sessions, queue.orders, '').active
    .filter(({ session }) => allowed.has(session.table_key) && (!table || session.table_key === table))
    .flatMap(({ session, orders }) => orders.filter(order => order.table_key === session.table_key));
}
