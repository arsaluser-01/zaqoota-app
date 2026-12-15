import { describe, expect, it } from 'vitest';
import type { TableOrderBatch } from '../../lib/tableOrders';
import { countTicketItems, selectOverviewTickets, selectTableVisits } from './staffOverviewTickets';

const opened_at = '2026-12-14T12:00:00Z';
const ticket = (id: string, session_id: string, table_key: string, status: TableOrderBatch['status']) =>
  ({ id, session_id, table_key, status, batch_no: 1, created_at: opened_at, confirmed_at: null,
    served_at: null, cancelled_at: null, cancellation_reason: null, currency: 'PKR', estimated_total: 100, lines: [] } satisfies TableOrderBatch);
const queue = {
  sessions: [
    { id: 'visit1', table_key: '1', status: 'open' as const, opened_at, estimated_total: 100 },
    { id: 'visit2', table_key: '2', status: 'open' as const, opened_at, estimated_total: 100 },
    { id: 'visit3', table_key: '1', status: 'closed' as const, opened_at, estimated_total: 100 },
  ],
  orders: [
    ticket('new', 'visit1', '1', 'submitted'),
    ticket('served', 'visit1', '1', 'served'),
    ticket('mismatch', 'visit1', '2', 'submitted'),
    ticket('other', 'visit2', '2', 'confirmed'),
    ticket('closed', 'visit3', '1', 'served'),
  ],
};
describe('Staff Overview ticket selection', () => {
  it('keeps the same open ticket batches without crossing restaurant table scope', () => {
    expect(selectOverviewTickets(queue, ['1']).map(row => row.id).sort()).toEqual(['new', 'served']);
  });
  it('filters to a selected authorized table', () => {
    expect(selectOverviewTickets(queue, ['1', '2', '3'], '2').map(row => row.id)).toEqual(['other']);
    expect(selectOverviewTickets(queue, ['1'], '2')).toEqual([]);
  });
  it('handles empty tables and an unavailable queue', () => {
    expect(selectOverviewTickets(queue, ['3'])).toEqual([]);
    expect(selectOverviewTickets(null, ['1'])).toEqual([]);
  });
});

describe('Live Tickets Table-wise visit detail', () => {
  it('keeps active and closed visits with their own table and excludes mismatched batches', () => {
    const visits = selectTableVisits(queue, ['1', '2'], '1');
    expect(visits?.active[0]?.orders.map(row => row.id)).toEqual(['new', 'served']);
    expect(visits?.history[0]?.orders.map(row => row.id)).toEqual(['closed']);
    expect(selectTableVisits(queue, ['1'], '2')).toBeNull();
    expect(selectTableVisits(queue, ['3'], '3')).toEqual({ active: [], history: [] });
  });

  it('counts quantities independently from the number of dish lines', () => {
    expect(countTicketItems([{ quantity: 2 }, { quantity: 3 }])).toBe(5);
    expect(countTicketItems([])).toBe(0);
  });
});
