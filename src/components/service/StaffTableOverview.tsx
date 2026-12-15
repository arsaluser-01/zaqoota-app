import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import type { TableOrderBatch } from '../../lib/tableOrders';
import { button, isOpenServiceRequest, type ServiceRequest, type ServiceRestaurant } from './service';

type Session = { id: string; table_key: string; status: 'open' | 'closed'; opened_at: string; estimated_total: number };
export type StaffTableData = { orders: TableOrderBatch[]; sessions: Session[] };

type Props = {
  restaurant: ServiceRestaurant; requests: ServiceRequest[];
  data: StaffTableData | null; connectionLabel: string; renderTickets: (table: string) => ReactNode;
  onAlerts: (table?: string) => void; onOrders: (table: string) => void;
};

export default function StaffTableOverview({ restaurant, requests, data, connectionLabel, renderTickets, onAlerts, onOrders }: Props) {
  const openTables = new Set(data?.sessions.filter(session => session.status === 'open').map(session => session.table_key));
  const tables = [...new Set(restaurant.tables)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  return <section aria-label="Table-wise live tickets" className="space-y-3">
    <p role="status" className="text-xs text-[#636D64] dark:text-[#9BA69C]">{connectionLabel}</p>
    {tables.length === 0 && <p className="text-sm">No tables are available in this workspace.</p>}
    {tables.map(table => {
      const active = openTables.has(table);
      const waiting = requests.filter(request => request.table_key === table && isOpenServiceRequest(request)).length;
      return <section key={table} aria-label={`Table ${table}`} className="min-w-0 space-y-2 rounded-2xl border border-current/15 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="break-words font-heading font-extrabold">Table {table}</h3>
            <p className="text-xs">{active ? 'Active visit' : data ? 'QR enabled · no active visit' : 'Visit status unavailable'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {waiting > 0 && <button type="button" className={button} onClick={() => onAlerts(table)}>Alerts ({waiting})</button>}
            <button type="button" className={button} onClick={() => onOrders(table)}>
              Build order <ChevronRight className="ml-1 inline" size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
        {renderTickets(table)}
      </section>;
    })}
  </section>;
}
