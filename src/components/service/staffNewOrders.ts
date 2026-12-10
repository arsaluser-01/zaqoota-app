import type { TableOrderBatch } from '../../lib/tableOrders';

export type NewOrderTable = { table: string; count: number };

export function summarizeStaffNewOrders(
  sessions: readonly { id: string; table_key: string; status: 'open' | 'closed' }[],
  orders: readonly Pick<TableOrderBatch, 'id' | 'session_id' | 'status'>[],
): NewOrderTable[] {
  // Only count batches in the same authorized queue used to show and confirm orders.
  const openTables = new Map(sessions.filter(session => session.status === 'open').map(session => [session.id, session.table_key]));
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (const order of orders) {
    if (order.status !== 'submitted' || seen.has(order.id)) continue;
    const table = openTables.get(order.session_id);
    if (!table) continue;
    seen.add(order.id);
    counts.set(table, (counts.get(table) ?? 0) + 1);
  }
  return [...counts].map(([table, count]) => ({ table, count }));
}
