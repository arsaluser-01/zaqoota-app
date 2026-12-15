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
  const visits = new Map<string, Session[]>();
  for (const session of data?.sessions ?? []) {
    const tableVisits = visits.get(session.table_key) ?? [];
    tableVisits.push(session);
    visits.set(session.table_key, tableVisits);
  }
  const tables = [...new Set(restaurant.tables)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  return <section aria-label="Table-wise live tickets" className="space-y-3">
    <p role="status" className="text-xs text-[#636D64] dark:text-[#9BA69C]">{connectionLabel}</p>
    {tables.length === 0 && <p className="text-sm">No tables are available in this workspace.</p>}
    <div className="grid items-start gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr))]">
    {tables.map(table => {
      const tableVisits = visits.get(table) ?? [];
      const visit = tableVisits.find(session => session.status === 'open');
      const activeOrders = visit ? data?.orders.filter(order => order.session_id === visit.id && order.table_key === table) ?? [] : [];
      const toConfirm = activeOrders.filter(order => order.status === 'submitted').length;
      const toServe = activeOrders.filter(order => order.status === 'confirmed').length;
      const waiting = requests.filter(request => request.table_key === table && isOpenServiceRequest(request)).length;
      return <section key={table} aria-label={`Table ${table}`} className="min-w-0 space-y-2 rounded-2xl border border-[#E6E2D8] bg-[#FFFCF6] p-3 dark:border-[#354037] dark:bg-[#1A201B]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="break-words font-heading font-extrabold">Table {table}</h3>
            <p className="text-xs">{visit ? 'Active visit' : data ? 'QR enabled · no active visit' : 'Visit status unavailable'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {waiting > 0 && <button type="button" className={button} onClick={() => onAlerts(table)}>Alerts ({waiting})</button>}
            <button type="button" className={button} onClick={() => onOrders(table)}>
              Build order <ChevronRight className="ml-1 inline" size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
        {tableVisits.length > 0 && <details className="rounded-xl border border-current/15 px-2">
          <summary className="min-h-11 cursor-pointer rounded-lg py-3 text-sm font-bold focus-visible:outline focus-visible:outline-2">
            Tickets &amp; visit details
            {(toConfirm > 0 || toServe > 0) && <span className="mt-1 block text-xs font-semibold">
              {toConfirm > 0 && <span className="text-amber-900 dark:text-amber-200">{toConfirm} to confirm</span>}
              {toConfirm > 0 && toServe > 0 && ' · '}
              {toServe > 0 && <span className="text-sky-900 dark:text-sky-200">{toServe} to serve</span>}
            </span>}
          </summary>
          <div className="space-y-2 pb-2">{renderTickets(table)}</div>
        </details>}
      </section>;
    })}
    </div>
  </section>;
}
