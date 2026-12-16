import { useRef, useState } from 'react';
import { actions } from '../service/service';
import type { MonitorTicket, summarizeOwnerRoster, summarizeOwnerService, summarizeRecentService } from './ownerServiceMonitorData';

type Summary = ReturnType<typeof summarizeOwnerService>;
type Row = Summary['rows'][number];
type Filter = 'all' | 'confirm' | 'serve' | 'bill' | 'request';
type Attention = { key: string; table: string; title: string; detail: string; time: string | null; rank: number; filter: Exclude<Filter, 'all'> };
const panel = 'min-w-0 rounded-2xl border border-current/15 p-3 sm:p-4';
const control = 'min-h-11 rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-offset-2 aria-pressed:bg-[#152e2b] aria-pressed:text-white dark:aria-pressed:bg-[#f6c66a] dark:aria-pressed:text-[#152e2b]';
const stage = { submitted: 'Awaiting confirmation', confirmed: 'Confirmed · not served', served: 'Served', cancelled: 'Cancelled' };
const age = (timestamp: string | null, at: number) => timestamp && Number.isFinite(Date.parse(timestamp))
  ? Math.max(0, Math.floor((at - Date.parse(timestamp)) / 60000)) : null;
const ageText = (timestamp: string | null, at: number) => {
  const minutes = age(timestamp, at);
  return minutes === null ? 'Time unavailable' : `${minutes} min`;
};

function attentionRows(rows: Row[], at: number): Attention[] {
  return rows.flatMap(row => {
    const tickets = row.tickets.flatMap((ticket): Attention[] => {
      const waiting = ticket.status === 'submitted';
      if (!waiting && ticket.status !== 'confirmed') return [];
      const time = waiting ? ticket.createdAt : ticket.confirmedAt;
      const long = waiting && (age(time, at) ?? -1) >= 15;
      return [{ key: 'ticket:' + ticket.key, table: row.table, title: `Order ${ticket.batch} · ${stage[ticket.status]}`,
        detail: long ? '15+ min unconfirmed' : waiting ? 'Order received' : 'Waiting to be served',
        time, rank: long ? 0 : waiting ? 3 : 4, filter: waiting ? 'confirm' : 'serve' }];
    });
    const bills: Attention[] = row.bills.filter(bill => bill.needsAttention).map(bill => ({ key: 'bill:' + bill.id, table: row.table, title: bill.label,
      detail: 'Open visit', time: null, rank: 1, filter: 'bill' }));
    const requests: Attention[] = row.requests.map(request => ({ key: 'request:' + request.id, table: row.table,
      title: actions[request.kind], detail: request.status === 'pending' ? 'Waiting for staff' : 'Accepted · in progress',
      time: request.created_at, rank: request.status === 'pending' ? 2 : 5, filter: 'request' }));
    return [...tickets, ...bills, ...requests];
  }).sort((a, b) => a.rank - b.rank || (a.time ? Date.parse(a.time) || Infinity : Infinity) -
    (b.time ? Date.parse(b.time) || Infinity : Infinity));
}

function TicketDetails({ ticket, at }: { ticket: MonitorTicket; at: number }) {
  return <li className="space-y-1 border-t border-current/15 py-2">
    <div className="flex flex-wrap justify-between gap-x-3 text-sm">
      <strong>Order {ticket.batch} · {stage[ticket.status]}</strong>
      <span>{ticket.status === 'confirmed'
        ? `${ageText(ticket.confirmedAt, at)} since confirmation` : `${ageText(ticket.createdAt, at)} since placed`}</span>
    </div>
    {ticket.items ? <ul className="text-sm">{ticket.items.map((item, index) =>
      <li className="break-words" key={index}>{item.quantity} × {item.name}</li>)}</ul>
      : <p className="text-xs">Item details unavailable</p>}
  </li>;
}

function RecentServiceActivity({ activity }: { activity: ReturnType<typeof summarizeRecentService> }) {
  const [tableFilter, setTableFilter] = useState('');
  const tables = [...new Set(activity.events.map(event => event.table))].sort((a,b) => a.localeCompare(b, undefined, { numeric: true }));
  const table = tables.includes(tableFilter) ? tableFilter : '';
  const matching = table ? activity.events.filter(event => event.table === table) : activity.events;
  const served = matching.filter(event => event.status === 'served').length;
  return <section className={panel} aria-labelledby="monitor-recent">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h3 id="monitor-recent" className="font-heading text-lg font-extrabold">Recent activity</h3>
        <p className="text-sm">Last 24 hours · Dine-in orders recorded in FoodLantern</p>
      </div>
      {tables.length > 0 && <label className="text-sm font-semibold">
        <span className="sr-only">Filter recent activity by table</span>
        <select className="min-h-11 rounded-xl border border-current/25 bg-white px-3 text-sm dark:bg-[#1A201B]"
          value={table} onChange={event => setTableFilter(event.target.value)}>
          <option value="">All tables</option>
          {tables.map(key => <option key={key} value={key}>Table {key}</option>)}
        </select>
      </label>}
    </div>
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      <span><strong className="tabular-nums">{served}</strong> served</span>
      <span><strong className="tabular-nums">{matching.length - served}</strong> cancelled</span>
      {!table && <span><strong className="tabular-nums">{activity.closedVisits}</strong> closed visits with orders</span>}
    </p>
    {matching.length ? <ul className="mt-3 min-w-0 divide-y divide-current/15 border-y border-current/15" aria-label="Recent completed orders">
      {matching.slice(0, 12).map(event => <li key={event.key}>
        <details className="min-w-0">
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm focus-visible:outline focus-visible:outline-offset-2">
            <span className="inline-flex max-w-full flex-wrap items-baseline gap-x-3 gap-y-1 align-middle">
              <strong>Table {event.table} · Order {event.batch}</strong>
              <span>{event.status === 'served' ? 'Served' : 'Cancelled'}</span>
              <time className="text-xs" dateTime={event.date}>{new Date(event.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time>
            </span>
          </summary>
          {event.items.length ? <ul className="pb-3 ps-4 text-sm">{event.items.map((item,index) =>
            <li key={index} className="break-words">{item.quantity} × {item.name}</li>)}</ul> : <p className="pb-3 ps-4 text-sm">Dish details unavailable.</p>}
        </details>
      </li>)}
    </ul> : <p className="mt-3 text-sm">No served or cancelled orders were returned for this period.</p>}
    {matching.length > 12 && <p className="mt-2 text-xs">Showing the latest 12. Filter by table to narrow the list.</p>}
    <p className="mt-2 text-xs">For longer trends, use Analytics. This is order activity, not sales or payment history.</p>
  </section>;
}

export function OwnerServiceMonitorView({ summary, updatedAt, stale, billingAvailable, roster = null, recent }: {
  summary: Summary; updatedAt: number; stale: boolean; billingAvailable: boolean; roster?: ReturnType<typeof summarizeOwnerRoster>; recent?: ReturnType<typeof summarizeRecentService>;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [availableStaffOpen, setAvailableStaffOpen] = useState(false);
  const attentionHeading = useRef<HTMLHeadingElement>(null);
  const floorHeading = useRef<HTMLHeadingElement>(null);
  const tableHeading = useRef<HTMLHeadingElement>(null);
  const [selected, setSelected] = useState<string>();
  const all = attentionRows(summary.rows, updatedAt);
  const matching = filter === 'all' ? all : all.filter(row => row.filter === filter);
  const row = summary.rows.find(row => row.table === selected) ??
    summary.rows.find(row => row.table === all[0]?.table) ??
    summary.rows.find(row => row.open) ?? summary.rows[0];
  const filters: [Filter, string][] = [['all', 'All'], ['confirm', 'To confirm'], ['serve', 'To serve'],
    ['bill', 'Bills'], ['request', 'Requests']];
  const focusPanel = (heading: HTMLHeadingElement | null) => {
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'nearest' });
  };
  const billCount = billingAvailable ? all.filter(item => item.filter === 'bill').length : null;
  const count = { all: all.length, confirm: summary.incoming, serve: summary.toServe, bill: billCount, request: summary.pending };
  const staffAvailable = !roster || roster.unknown > 0 ? 'Unavailable' : roster.available;
  const summaryCards = [
    { label: 'Open tables', value: summary.openTables, action: () => focusPanel(floorHeading.current) },
    { label: 'To confirm', value: summary.incoming, action: () => { setFilter('confirm'); focusPanel(attentionHeading.current); } },
    { label: 'To serve', value: summary.toServe, action: () => { setFilter('serve'); focusPanel(attentionHeading.current); } },
    { label: 'Waiters available', value: staffAvailable, action: () => setAvailableStaffOpen(open => !open) },
  ];
  return <div className="@container min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className="font-semibold">{stale ? 'Last confirmed' : 'Updated'} <time dateTime={new Date(updatedAt).toISOString()}>
        {new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </time></span>
      {!stale && <span>Refreshes every 15 seconds while visible</span>}
    </div>
    <div className="grid grid-cols-2 gap-2 @min-[42rem]:grid-cols-4" role="group" aria-label="Live activity counts">
      {summaryCards.map(({ label, value, action }) => <button key={label} type="button"
        aria-expanded={label === 'Waiters available' ? availableStaffOpen : undefined}
        aria-controls={label === 'Waiters available' ? 'monitor-waiter-status' : undefined}
        className={control + ' min-w-0 bg-current/5 text-start hover:border-current'} onClick={action}>
        <span className="block text-xs">{label}</span><strong className="block break-words font-heading text-lg tabular-nums sm:text-xl">{value}</strong>
      </button>)}
    </div>
    <div id="monitor-waiter-status" className={panel} hidden={!availableStaffOpen}>
      <h3 className="font-bold">Waiter availability</h3>
      {roster ? <p className="text-sm">{roster.available} available · {roster.break} on break · {roster.off_shift} off shift{roster.unknown > 0 && ` · ${roster.unknown} status unknown`}</p>
        : <p className="text-sm">Waiter availability couldn’t be loaded. Try Refresh now.</p>}
    </div>
    <p className="text-xs">Live counts show work still open now. Completed orders are listed in Recent activity.</p>
    {all.length === 0 && recent && <RecentServiceActivity activity={recent} />}
    <div className="grid min-w-0 items-start gap-4 @min-[50rem]:grid-cols-2">
      <section className={panel} aria-labelledby="monitor-attention">
        <h3 ref={attentionHeading} tabIndex={-1} id="monitor-attention" className="font-heading text-lg font-extrabold">Needs attention</h3>
        <p className="mb-3 text-xs">Long waits first. Select a row to inspect its table.</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter attention">
          {filters.map(([key, label]) => <button className={control} aria-pressed={filter === key} key={key} type="button" onClick={() => setFilter(key)}>{label}{count[key] !== null && <span className="ms-1.5 tabular-nums">{count[key]}</span>}</button>)}
        </div>
        {matching.length ? <ul className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1" aria-label="Current attention">
          {matching.map(item => <li key={item.key}>
            <button type="button" aria-pressed={row?.table === item.table} onClick={() => { setSelected(item.table); tableHeading.current?.focus(); }}
              className={control + ' w-full break-words text-start'}>
              <span className="block text-xs">Table {item.table} · {item.detail}</span>
              <span className="block">{item.title}{item.time && ` · ${ageText(item.time, updatedAt)}`}</span>
            </button>
          </li>)}
        </ul> : <p className="mt-3 text-sm">{filter === 'bill' && !billingAvailable
          ? 'No bill status was returned for the current floor.' : 'Nothing needs attention in this view.'}</p>}
        {summary.incoming > 0 && <p className="mt-3 text-xs">Oldest ticket awaiting confirmation: {summary.oldest ? ageText(summary.oldest, updatedAt) : 'Time unavailable'}</p>}
        <p className="mt-3 text-xs">{summary.pending} unresolved requests returned in the past four hours.
          {summary.requestLimitReached && ' The queue reached its 250-row limit. This count may be partial.'}</p>
      </section>
      <section className={panel} aria-labelledby="monitor-floor">
        <h3 ref={floorHeading} tabIndex={-1} id="monitor-floor" className="font-heading text-lg font-extrabold">Live floor</h3>
        <p className="mb-3 text-xs">{summary.configuredCount === null ? 'QR table configuration unavailable'
          : `${summary.configuredCount} configured QR tables`} · {summary.openTables} with open visits</p>
        {summary.rows.length ? <ul className="grid max-h-64 grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2 overflow-y-auto pr-1" aria-label="Floor tables">
          {summary.rows.map(table => <li key={table.table} className="min-w-0">
            <button className={control + ' h-full w-full break-words text-start'} type="button" aria-pressed={table.table === row?.table} onClick={() => setSelected(table.table)}>
              <span className="block">Table {table.table}</span>
              <span className="block text-xs">{table.open ? 'Active visit' : table.configured ? 'Idle · no open visit' : 'No open visit'}</span>
              <span className="block text-xs">{table.tickets.filter(ticket => ticket.status === 'submitted' || ticket.status === 'confirmed').length} active · {table.requests.length} requests</span>
              {!table.configured && <span className="block text-xs">{summary.configuredCount === null ? 'QR status unknown' : 'Outside QR list'}</span>}
            </button>
          </li>)}
        </ul> : <p className="text-sm">No tables in the current snapshot.</p>}
        {row && <section aria-labelledby="monitor-table" className="mt-4 space-y-2 border-t border-current/15 pt-3">
          <h4 ref={tableHeading} tabIndex={-1} id="monitor-table" className="break-words font-bold">Table {row.table} · {row.open ? 'Active visit' : 'No open visit'}</h4>
          {row.bills.length > 0 && <ul className="text-sm">{row.bills.map(bill => <li key={bill.id}>{bill.label}</li>)}</ul>}
          {row.requests.length > 0 && <ul className="text-sm" aria-label="Recent service requests">{row.requests.map(request =>
            <li key={request.id}>{actions[request.kind]} · {request.status === 'pending' ? 'Waiting for staff' : 'Accepted · in progress'} · {ageText(request.created_at, updatedAt)}</li>)}</ul>}
          {row.tickets.length > 0 && <ul aria-label="Current visit tickets">{row.tickets.map(ticket => <TicketDetails key={ticket.key} ticket={ticket} at={updatedAt} />)}</ul>}
          {!row.tickets.length && !row.requests.length && !row.bills.length && <p className="text-sm">No current tickets, bill alerts or recent open requests for this table.</p>}
        </section>}
      </section>
    </div>
    {all.length > 0 && recent && <RecentServiceActivity activity={recent} />}
  </div>;
}
