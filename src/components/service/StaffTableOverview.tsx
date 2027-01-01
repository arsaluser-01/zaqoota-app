import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import type { TableOrderBatch } from '../../lib/tableOrders';
import { button, input, isOpenServiceRequest, type ServiceRequest, type ServiceRestaurant } from './service';

type Session = { id: string; table_key: string; status: 'open' | 'closed'; opened_at: string; estimated_total: number };
export type StaffTableData = { orders: TableOrderBatch[]; sessions: Session[] };

type Props = {
  restaurant: ServiceRestaurant; requests: ServiceRequest[];
  data: StaffTableData | null; connectionLabel: string; renderTickets: (table: string) => ReactNode;
  selected?: string; onSelect?: (table: string) => void;
  onAlerts: (table?: string) => void; onOrders: (table: string) => void;
};

export default function StaffTableOverview({ restaurant, requests, data, connectionLabel, renderTickets, onAlerts, onOrders, selected = '', onSelect }: Props) {
  const detailId = useId();
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const tableHeading = useRef<HTMLHeadingElement>(null);
  const cardButtons = useRef(new Map<string, HTMLButtonElement>());
  const previous = useRef('');
  const visits = new Map<string, Session[]>();
  for (const session of data?.sessions ?? []) {
    const tableVisits = visits.get(session.table_key) ?? [];
    tableVisits.push(session);
    visits.set(session.table_key, tableVisits);
  }
  const tables = [...new Set(restaurant.tables)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const activeTable = tables.includes(selected) ? selected : '';
  useEffect(() => {
    if (activeTable) panelHeading.current?.focus();
    else if (previous.current) (cardButtons.current.get(previous.current) ?? tableHeading.current)?.focus();
    previous.current = activeTable;
  }, [activeTable]);

  if (activeTable) return <section aria-labelledby={detailId} className="min-w-0 space-y-4">
    <header className="space-y-2 border-b border-current/15 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className={button + ' inline-flex items-center gap-1.5'} onClick={() => onSelect?.('')}>
          <ArrowLeft size={16} aria-hidden="true" /> All tables
        </button>
        <label className="flex min-w-0 max-w-full items-center gap-2 text-xs font-semibold">
          Switch table
          <select className={input + ' min-w-0 max-w-full'} value={activeTable} onChange={event => onSelect?.(event.target.value)}>
            {tables.map(table => <option key={table} value={table}>Table {table}</option>)}
          </select>
        </label>
      </div>
      <h3 id={detailId} ref={panelHeading} tabIndex={-1} data-work-focus-anchor
        className="font-heading text-2xl font-extrabold [overflow-wrap:anywhere]">Table {activeTable}</h3>
      <p role="status" className="text-xs text-ink-muted dark:text-cream-muted">{connectionLabel}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => onOrders(activeTable)}>Build order</button>
        <button type="button" className={button} onClick={() => onAlerts(activeTable)}>Service requests</button>
      </div>
    </header>
    {renderTickets(activeTable)}
  </section>;

  return <section aria-label="Table-wise live tickets" className="space-y-3">
    <h3 ref={tableHeading} tabIndex={-1} className="sr-only">Tables</h3>
    <p role="status" className="text-xs text-ink-muted dark:text-cream-muted">{connectionLabel}</p>
    {tables.length === 0 && <p className="text-sm">No tables are available in this workspace.</p>}
    <div className="grid items-stretch gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr))]">
    {tables.map(table => {
      const tableVisits = visits.get(table) ?? [];
      const visit = tableVisits.find(session => session.status === 'open');
      const activeOrders = visit ? data?.orders.filter(order => order.session_id === visit.id && order.table_key === table) ?? [] : [];
      const toConfirm = activeOrders.filter(order => order.status === 'submitted').length;
      const toServe = activeOrders.filter(order => order.status === 'confirmed').length;
      const waiting = requests.filter(request => request.table_key === table && isOpenServiceRequest(request)).length;
      return <section key={table} aria-label={`Table ${table}`} className={`flex min-w-0 flex-col gap-2 rounded-2xl border bg-[#FFFCF6] p-3 dark:bg-night-panel border-paper-border dark:border-[#354037]`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="break-words font-heading font-extrabold [overflow-wrap:anywhere]">Table {table}</h4>
            <p className="text-xs">{visit ? 'Active visit' : data ? 'QR enabled · no active visit' : 'Visit status unavailable'}</p>
          </div>
          {waiting > 0 && <button type="button" className={button} onClick={() => onAlerts(table)}>Alerts ({waiting})</button>}
        </div>
        {(toConfirm > 0 || toServe > 0) && <p className="text-xs font-semibold">
          {toConfirm > 0 && <span className="text-amber-900 dark:text-amber-200">{toConfirm} to confirm</span>}
          {toConfirm > 0 && toServe > 0 && ' · '}
          {toServe > 0 && <span className="text-sky-900 dark:text-sky-200">{toServe} to serve</span>}
        </p>}
        <div className="mt-auto flex flex-wrap gap-2">
          {tableVisits.length > 0 && <button type="button" className={button + ' bg-olive-deep text-white dark:bg-brass dark:text-night-base'}
            ref={node => { if (node) cardButtons.current.set(table, node); else cardButtons.current.delete(table); }}
            aria-label={`View Table ${table} details`} onClick={() => onSelect?.(table)}>View table</button>}
          <button type="button" className={button} onClick={() => onOrders(table)}>
            Build order <ChevronRight className="ml-1 inline" size={14} aria-hidden="true" />
          </button>
        </div>
      </section>;
    })}
    </div>
  </section>;
}
