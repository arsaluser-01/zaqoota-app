import { isOpenServiceRequest, supportedServiceRequests } from '../service/service';

export function summarizeOwnerService(sessions: unknown[], orders: unknown[], requests: unknown[]) {
  const openSessions = new Map<string, string>();
  const tables = new Map<string, { table: string; open: boolean; tickets: { batch: number; createdAt: string }[]; requests: ReturnType<typeof supportedServiceRequests> }>();
  const getTable = (table: string) => {
    const existing = tables.get(table);
    if (existing) return existing;
    const row: NonNullable<ReturnType<typeof tables.get>> = { table, open: false, tickets: [], requests: [] };
    tables.set(table, row);
    return row;
  };

  for (const raw of sessions) {
    const session = raw as Partial<{ id: string; table_key: string; status: string }> | null;
    if (session?.status !== 'open' || typeof session.id !== 'string' || typeof session.table_key !== 'string') continue;
    openSessions.set(session.id, session.table_key);
    getTable(session.table_key).open = true;
  }
  const seenOrders = new Set<string>();
  for (const raw of orders) {
    const order = raw as Partial<{ id: string; status: string; session_id: string; table_key: string; batch_no: number; created_at: string }> | null;
    if (order?.status !== 'submitted' || typeof order.session_id !== 'string' || typeof order.batch_no !== 'number' ||
        typeof order.created_at !== 'string' || !Number.isFinite(Date.parse(order.created_at))) continue;
    const table = openSessions.get(order.session_id);
    if (table === undefined || table !== order.table_key) continue;
    const key = order.id ?? JSON.stringify([order.session_id, order.batch_no]);
    if (seenOrders.has(key)) continue;
    seenOrders.add(key);
    getTable(table).tickets.push({ batch: order.batch_no, createdAt: order.created_at });
  }
  const seenRequests = new Set<string>();
  for (const request of supportedServiceRequests(requests).filter(isOpenServiceRequest)) {
    if (seenRequests.has(request.id)) continue;
    seenRequests.add(request.id);
    getTable(request.table_key).requests.push(request);
  }
  const rows = [...tables.values()].sort((a, b) => a.table.localeCompare(b.table, undefined, { numeric: true }));
  const tickets = rows.flatMap(row => row.tickets).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return {
    rows,
    openTables: rows.filter(row => row.open).length,
    incoming: tickets.length,
    oldest: tickets[0]?.createdAt,
    requestLimitReached: requests.length >= 250,
    pending: rows.reduce((total, row) => total + row.requests.length, 0),
  };
}
