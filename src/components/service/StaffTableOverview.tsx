import { ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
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
  const [selected, setSelected] = useState<string | null>(null);
  const detailId = useId();
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const tableHeading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const visits = new Map<string, Session[]>();
  for (const session of data?.sessions ?? []) {
    const tableVisits = visits.get(session.table_key) ?? [];
    tableVisits.push(session);
    visits.set(session.table_key, tableVisits);
  }
  const tables = [...new Set(restaurant.tables)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const activeTable = selected !== null && tables.includes(selected) && visits.has(selected) ? selected : null;
  useEffect(() => {
    if (activeTable !== null) panelHeading.current?.focus();
    else if (selected !== null) {
      (opener.current?.isConnected ? opener.current : tableHeading.current)?.focus();
      setSelected(null);
    }
  }, [activeTable, selected]);

  function closeDetails() {
    (opener.current?.isConnected ? opener.current : tableHeading.current)?.focus();
    setSelected(null);
  }

  return <section aria-label="Table-wise live tickets" className="space-y-3">
    <h3 ref={tableHeading} tabIndex={-1} className="sr-only">Tables</h3>
    <p role="status" className="text-xs text-[#636D64] dark:text-[#9BA69C]">{connectionLabel}</p>
    {tables.length === 0 && <p className="text-sm">No tables are available in this workspace.</p>}
    <div className="grid items-stretch gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr))]">
    {tables.map(table => {
      const tableVisits = visits.get(table) ?? [];
      const visit = tableVisits.find(session => session.status === 'open');
      const activeOrders = visit ? data?.orders.filter(order => order.session_id === visit.id && order.table_key === table) ?? [] : [];
      const toConfirm = activeOrders.filter(order => order.status === 'submitted').length;
      const toServe = activeOrders.filter(order => order.status === 'confirmed').length;
      const waiting = requests.filter(request => request.table_key === table && isOpenServiceRequest(request)).length;
      const isSelected = activeTable === table;
      return <section key={table} aria-label={`Table ${table}`} className={`flex min-w-0 flex-col gap-2 rounded-2xl border bg-[#FFFCF6] p-3 dark:bg-[#1A201B] ${isSelected ? 'border-[#80733F] dark:border-[#C5A059]' : 'border-[#E6E2D8] dark:border-[#354037]'}`}>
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
          {tableVisits.length > 0 && <button type="button" className={button + ' bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'}
            aria-label={`View Table ${table} details`} aria-expanded={isSelected} aria-controls={detailId}
            onClick={event => {
              if (isSelected) { closeDetails(); return; }
              opener.current = event.currentTarget;
              setSelected(table);
            }}>View table</button>}
          <button type="button" className={button} onClick={() => onOrders(table)}>
            Build order <ChevronRight className="ml-1 inline" size={14} aria-hidden="true" />
          </button>
        </div>
      </section>;
    })}
    </div>
    <section id={detailId} aria-labelledby={`${detailId}-heading`} hidden={activeTable === null}
      className="min-w-0 space-y-4 rounded-2xl border border-current/15 p-3 sm:p-5">
      {activeTable !== null && <>
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h3 ref={panelHeading} tabIndex={-1} id={`${detailId}-heading`} data-work-focus-anchor
            className="break-words font-heading text-lg font-extrabold [overflow-wrap:anywhere]">Table {activeTable} details</h3>
          <button type="button" className={button} onClick={closeDetails}>Hide table details</button>
        </header>
        {renderTickets(activeTable)}
      </>}
    </section>
  </section>;
}
