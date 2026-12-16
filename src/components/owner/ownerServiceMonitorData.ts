import { isOpenServiceRequest, supportedServiceRequests } from '../service/service';
import type { TableOrderBatch } from '../../lib/tableOrders';

export type MonitorTicket = {
  key: string;
  batch: number;
  status: TableOrderBatch['status'];
  createdAt: string | null;
  confirmedAt: string | null;
  items: { name: string; quantity: number }[] | null;
};
const timestamp = (value: unknown) =>
  typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;

export function summarizeOwnerService(sessions: unknown[], orders: unknown[], requests: unknown[], configured: string[] | null = null) {
  const openSessions = new Map<string, string>();
  const configuredTables = new Set(configured);
  const tables = new Map<string, {
    table: string; open: boolean; configured: boolean;
    tickets: MonitorTicket[]; bills: { id: string; label: string; needsAttention: boolean }[];
    requests: ReturnType<typeof supportedServiceRequests>;
  }>();
  const getTable = (table: string) => {
    const existing = tables.get(table);
    if (existing) return existing;
    const row: NonNullable<ReturnType<typeof tables.get>> = {
      table, open: false, configured: configuredTables.has(table), tickets: [], bills: [], requests: [],
    };
    tables.set(table, row);
    return row;
  };

  for (const table of configuredTables) getTable(table);
  for (const raw of sessions) {
    const session = raw as Partial<{ id: string; table_key: string; status: string; bill_state: string }> | null;
    if (session?.status !== 'open' || typeof session.id !== 'string' || typeof session.table_key !== 'string' || openSessions.has(session.id)) continue;
    openSessions.set(session.id, session.table_key);
    const row = getTable(session.table_key);
    row.open = true;
    const billLabels = { available: 'Bill not issued', requested: 'Bill requested', issued: 'Bill issued',
      needs_review: 'Bill needs review', paid: 'Payment recorded' } as const;
    const billState = session.bill_state;
    if (billState && Object.hasOwn(billLabels, billState)) {
      row.bills.push({ id: session.id, label: billLabels[billState as keyof typeof billLabels],
        needsAttention: billState === 'requested' || billState === 'needs_review' });
    }
  }
  const seenOrders = new Set<string>();
  for (const raw of orders) {
    const order = raw as Partial<TableOrderBatch> | null;
    if (!order || typeof order.session_id !== 'string' || !Number.isSafeInteger(order.batch_no) ||
        (order.status !== 'submitted' && order.status !== 'confirmed' && order.status !== 'served' && order.status !== 'cancelled')) continue;
    const table = openSessions.get(order.session_id);
    if (table === undefined || table !== order.table_key || order.batch_no === undefined) continue;
    const key = order.id ?? JSON.stringify([order.session_id, order.batch_no]);
    if (seenOrders.has(key)) continue;
    seenOrders.add(key);
    const items = Array.isArray(order.lines) && order.lines.length > 0 && order.lines.every(line =>
      line && typeof line.name === 'string' && Number.isSafeInteger(line.quantity) && line.quantity > 0)
      ? order.lines.map(({ name, quantity }) => ({ name, quantity })) : null;
    getTable(table).tickets.push({ key, batch: order.batch_no, status: order.status,
      createdAt: timestamp(order.created_at), confirmedAt: timestamp(order.confirmed_at), items });
  }
  const seenRequests = new Set<string>();
  for (const request of supportedServiceRequests(requests).filter(isOpenServiceRequest)) {
    if (seenRequests.has(request.id)) continue;
    seenRequests.add(request.id);
    getTable(request.table_key).requests.push(request);
  }
  const rows = [...tables.values()].sort((a, b) => a.table.localeCompare(b.table, undefined, { numeric: true }));
  const tickets = rows.flatMap(row => row.tickets);
  const incoming = tickets.filter(ticket => ticket.status === 'submitted');
  const times = incoming.flatMap(ticket => ticket.createdAt ? [ticket.createdAt] : []);
  return {
    rows,
    configuredCount: configured === null ? null : configuredTables.size,
    openTables: rows.filter(row => row.open).length,
    incoming: incoming.length,
    oldest: times.length === incoming.length ? times.sort((a, b) => Date.parse(a) - Date.parse(b))[0] : undefined,
    toServe: tickets.filter(ticket => ticket.status === 'confirmed').length,
    requestLimitReached: requests.length >= 250,
    pending: rows.reduce((total, row) => total + row.requests.length, 0),
  };
}

export function summarizeOwnerRoster(payload: unknown) {
  const raw = payload as { staff?: unknown } | null;
  if (!Array.isArray(raw?.staff)) return null;
  const seen = new Set<string>();
  const counts = { available: 0, break: 0, off_shift: 0, unknown: 0 };
  for (const member of raw.staff) {
    if (!member || typeof member.id !== 'string' || member.role !== 'waiter') return null;
    if (seen.has(member.id)) continue;
    seen.add(member.id);
    const status: unknown = member.availability;
    if (status === 'available' || status === 'break' || status === 'off_shift') counts[status]++;
    else counts.unknown++;
  }
  return counts;
}

export function summarizeRecentService(sessions: unknown[], orders: unknown[], at: number) {
  const visitTables = new Map<string, string>();
  const closedVisits = new Set<string>();
  for (const raw of sessions) {
    const visit = raw as { id?: unknown; table_key?: unknown; status?: unknown } | null;
    if (typeof visit?.id !== 'string' || typeof visit.table_key !== 'string' ||
        (visit.status !== 'open' && visit.status !== 'closed') || visitTables.has(visit.id)) continue;
    visitTables.set(visit.id, visit.table_key);
    if (visit.status === 'closed') closedVisits.add(visit.id);
  }
  const events: { key: string; table: string; batch: number; status: 'served' | 'cancelled'; date: string; items: { name: string; quantity: number }[] }[] = [];
  const seen = new Set<string>();
  if (Number.isFinite(at)) for (const raw of orders) {
    const order = raw as Partial<TableOrderBatch> | null;
    if (!order || typeof order.session_id !== 'string' || typeof order.table_key !== 'string' ||
        visitTables.get(order.session_id) !== order.table_key || !Number.isSafeInteger(order.batch_no) || order.batch_no === undefined ||
        (order.status !== 'served' && order.status !== 'cancelled')) continue;
    const date = timestamp(order.status === 'served' ? order.served_at : order.cancelled_at);
    if (!date || Date.parse(date) <= at - 86400000 || Date.parse(date) > at) continue;
    const key = typeof order.id === 'string' ? order.id : JSON.stringify([order.session_id, order.batch_no]);
    if (seen.has(key)) continue;
    seen.add(key);
    const items = Array.isArray(order.lines) ? order.lines.flatMap(line =>
      line && typeof line.name === 'string' && Number.isSafeInteger(line.quantity) && line.quantity > 0
        ? [{ name: line.name, quantity: line.quantity }] : []) : [];
    events.push({ key, table: order.table_key, batch: order.batch_no, status: order.status, date, items });
  }
  events.sort((a,b) => Date.parse(b.date) - Date.parse(a.date) || b.batch - a.batch);
  return { events, closedVisits: closedVisits.size };
}
