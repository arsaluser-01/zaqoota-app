import { staffOrderStatus, staffRequestStatus } from './staffWorkspace';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, ChevronRight, CircleDollarSign, Clock3, UtensilsCrossed } from 'lucide-react';
import { formatPrice } from '../../lib/currency';
import { createOrderQueueRefreshGate } from '../../lib/orderQueueRefresh';
import { summarizeStaffFloor } from '../../lib/staffFloorSummary';
import type { TableOrderBatch } from '../../lib/tableOrders';
import { supabase } from '../../lib/supabase';
import { button, isOpenServiceRequest, requestAgeMinutes, serviceRequestUrgency, type ServiceRequest, type ServiceRestaurant } from './service';

type Session = { id: string; table_key: string; status: 'open' | 'closed'; opened_at: string; estimated_total: number };
type Data = { orders: TableOrderBatch[]; sessions: Session[] };
type StaffMember = { id: string; email: string; display_name: string | null; role: 'waiter'; tables: string[]; coverage_tables?: string[]; open_requests: number; availability?: string; active_sessions?: number; overdue_requests?: number; completed_recent?: number };

type Props = {
  restaurant: ServiceRestaurant; requests: ServiceRequest[]; staff: StaffMember[] | null;
  onAlerts: (table?: string) => void; onOrders: (table: string) => void;
  onAssignments?: (table: string) => void; rosterCurrent?: boolean;
};

export default function StaffTableOverview(props: Props) {
  const { id, role } = props.restaurant;
  return <StaffTableView key={JSON.stringify([id, role])} {...props} />;
}

function StaffTableView({ restaurant, requests, staff, onAlerts, onOrders, onAssignments, rosterCurrent }: Props) {
  const [data, setData] = useState<Data | null>(null);
  const [connection, setConnection] = useState<'loading' | 'ready' | 'retrying' | 'unavailable'>('loading');
  const [refreshGate] = useState(createOrderQueueRefreshGate);
  const active = useRef(false);
  const refresh = useCallback(async () => {
    if (!supabase || document.hidden || !active.current) return;
    const acceptResult = refreshGate.begin();
    try {
      const { data: result, error } = await supabase.rpc('get_staff_order_queue', { p_restaurant: restaurant.id });
      if (!active.current || !acceptResult()) return;
      if (error?.code === '42501') {
        setData(null);
        setConnection('unavailable');
      } else if (error || !Array.isArray(result?.orders) || !Array.isArray(result?.sessions)) {
        setConnection('retrying');
      } else {
        setData(result as Data);
        setConnection('ready');
      }
    } catch {
      if (active.current && acceptResult()) setConnection('retrying');
    }
  }, [refreshGate, restaurant.id]);

  useEffect(() => {
    active.current = true;
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active.current = false;
      refreshGate.invalidate();
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [refresh, refreshGate]);

  const connectionLabel = connection === 'ready' ? 'Updated just now · refreshes every 15 seconds' :
    connection === 'unavailable' ? 'Table access unavailable' :
    connection === 'retrying' ? (data ? 'Showing last confirmed table details. Retrying…' : 'Could not load table details. Retrying…') :
    'Loading your tables…';

  const sessions = data?.sessions.filter(session => session.status === 'open') ?? [];
  const rows = (restaurant.tables ?? []).slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const openRequests = requests.filter(isOpenServiceRequest);
  const overdue = openRequests.filter(request => ['overdue', 'critical'].includes(serviceRequestUrgency(request)));
  const floorSummary = summarizeStaffFloor({
    tables: rows,
    sessions,
    requests: openRequests,
    assignedTables: staff?.flatMap(member => member.tables),
  });

  const verifiedRoster = rosterCurrent && staff?.every(member =>
    Array.isArray(member.coverage_tables) && ['available', 'break', 'off_shift'].includes(member.availability ?? ''));
  const coveredTables = new Set(verifiedRoster ? staff?.flatMap(member =>
    member.availability === 'available' ? member.coverage_tables ?? [] : []) : []);

  return <section className={restaurant.role === 'waiter' ? 'space-y-3 sm:space-y-5' : 'space-y-5'} aria-labelledby="staff-tables-title">
    <header className={`flex items-end justify-between gap-2 ${restaurant.role === 'waiter' ? '' : 'flex-wrap'}`}><div className="min-w-0"><p className={`text-xs font-extrabold uppercase tracking-[.16em] text-[#8B6B2D] dark:text-[#D6B96D] ${restaurant.role === 'waiter' ? 'hidden sm:block' : ''}`}>{restaurant.role === 'waiter' ? 'Your section' : 'Floor overview'}</p><h2 id="staff-tables-title" className="mt-1 font-heading text-2xl font-extrabold">Tables</h2><p role="status" className="mt-1 text-xs text-[#636D64] dark:text-[#9BA69C]">{connectionLabel}</p></div>
      <button type="button" className={button + ' inline-flex shrink-0 items-center gap-2'} onClick={() => onAlerts()}><Bell size={16} aria-hidden="true" /> Alerts <span className="rounded-full bg-[#F2E8CB] px-2 py-0.5 text-xs text-[#523E14] dark:bg-[#383221] dark:text-[#E4CB8B]">{openRequests.length}</span></button>
    </header>
    {overdue.length > 0 && <button type="button" onClick={() => onAlerts()} className="flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-50 px-4 py-3 text-left text-amber-950 dark:bg-amber-950/25 dark:text-amber-100"><span><strong>{overdue.length} request{overdue.length === 1 ? '' : 's'} need attention</strong><span className="block text-sm">Oldest waiting {requestAgeMinutes(overdue[0].created_at)} min</span></span><ChevronRight aria-hidden="true" /></button>}
    {data && <div role="group" aria-label="Live floor summary" className={`grid gap-2 ${restaurant.role === 'waiter' ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
      <FloorMetric label="Active" value={floorSummary.activeSessions} />
      <FloorMetric label="QR ready" value={floorSummary.qrReady} />
      {restaurant.role !== 'waiter' && <FloorMetric label="Unassigned" value={floorSummary.unassigned ?? '—'} />}
      <button type="button" onClick={() => onAlerts()} aria-label={`Open ${floorSummary.openRequests} service requests`} className="min-h-16 min-w-0 rounded-2xl border border-[#E6E2D8] bg-white px-3 py-2 text-left dark:border-[#354037] dark:bg-[#1A201B]">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-[#687368] dark:text-[#AAB4AA]">Open requests</span><span className="mt-1 block text-xl font-extrabold">{floorSummary.openRequests}</span>
      </button>
    </div>}
    {!data ? <div role="status" className="rounded-2xl border border-dashed border-[#B8C0B5] p-5 text-sm text-[#636D64] dark:border-[#425044] dark:text-[#9BA69C]">{connection === 'unavailable' ? 'Session and order details are unavailable.' : connection === 'retrying' ? 'Session and order details could not be confirmed.' : 'Loading session and order details…'}</div> : rows.length === 0 ? <div className="rounded-3xl border border-dashed border-[#B8C0B5] p-8 text-center dark:border-[#425044]"><UtensilsCrossed className="mx-auto text-[#788178]" aria-hidden="true" /><h3 className="mt-3 font-heading font-extrabold">No tables assigned</h3><p className="mt-1 text-sm text-[#636D64] dark:text-[#9BA69C]">Ask a manager to add tables to your section.</p></div> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map(table => {
        const session = sessions.find(item => item.table_key === table);
        const tableRequests = openRequests.filter(request => request.table_key === table).sort((a, b) => a.created_at.localeCompare(b.created_at));
        const orders = session ? data.orders.filter(order => order.session_id === session.id) : [];
        const latestOrder = orders.sort((a, b) => b.batch_no - a.batch_no)[0];
        const hasNewOrder = restaurant.role !== 'waiter' && orders.some(order => order.status === 'submitted');
        const coverageUnknown = hasNewOrder && (!verifiedRoster || connection !== 'ready');
        const needsCoverage = hasNewOrder && !coverageUnknown && !coveredTables.has(table);
        const assigned = staff?.find(member => member.tables.includes(table));
        return <article key={table} className="overflow-hidden rounded-3xl border border-[#E2E4DC] bg-white shadow-sm dark:border-[#354037] dark:bg-[#1A201B]">
          <header className={`flex items-start justify-between gap-3 border-b px-4 py-4 ${session ? 'border-emerald-900/10 bg-[#EFF4E9] dark:border-emerald-100/10 dark:bg-[#232C23]' : 'border-[#E6E2D8] bg-[#F8F7F3] dark:border-[#354037] dark:bg-[#202720]'}`}>
            <div><p className="text-xs font-bold uppercase tracking-wider text-[#687368] dark:text-[#AAB4AA]">Table</p><h3 className="font-heading text-2xl font-extrabold">{table}</h3></div>
            <span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${session ? 'bg-emerald-100 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100' : 'bg-[#E9ECE5] text-[#404A40] dark:bg-[#303A32] dark:text-[#D8DFD6]'}`}>{session ? 'Active session' : 'QR enabled · no session'}</span>
          </header>
          <div className="space-y-3 p-4">
            <p className="text-sm"><span className="text-[#687368] dark:text-[#AAB4AA]">Assigned to</span><strong className="ml-2">{assigned ? assigned.display_name || assigned.email : restaurant.role === 'waiter' ? 'You' : 'Unassigned'}</strong></p>
            {(needsCoverage || coverageUnknown) && <div className="space-y-1.5 rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/25 dark:text-amber-100">
              <p className="font-bold">{needsCoverage ? 'New order needs staff coverage' : 'Order coverage could not be confirmed'}</p>
              <p>Review the assignment or open table orders to handle it yourself.</p>
              {onAssignments && <button type="button" className={button} onClick={() => onAssignments(table)}>Review table assignment</button>}
            </div>}
            {session ? <>
              <div className="grid grid-cols-2 gap-2"><div className="rounded-xl bg-[#F5F5F0] p-3 dark:bg-[#202720]"><p className="text-xs text-[#687368] dark:text-[#AAB4AA]">Session open</p><p className="mt-1 flex items-center gap-1.5 text-sm font-bold"><Clock3 size={14} aria-hidden="true" />{requestAgeMinutes(session.opened_at)} min</p></div><div className="rounded-xl bg-[#F5F5F0] p-3 dark:bg-[#202720]"><p className="text-xs text-[#687368] dark:text-[#AAB4AA]">Running estimate</p><p className="mt-1 flex items-center gap-1.5 text-sm font-bold"><CircleDollarSign size={15} aria-hidden="true" />{formatPrice(session.estimated_total)}</p></div></div>
              <p className="text-sm text-[#687368] dark:text-[#AAB4AA]">Latest order: <strong className="text-current">{latestOrder ? staffOrderStatus[latestOrder.status] : 'No submitted batches'}</strong></p>
              <p className="text-xs text-[#687368] dark:text-[#AAB4AA]">Running estimate only. The POS remains authoritative for the final bill.</p>
            </> : <p className="rounded-xl bg-[#F5F5F0] p-3 text-sm text-[#687368] dark:bg-[#202720] dark:text-[#AAB4AA]">No active dining session. A QR code does not indicate that guests are seated.</p>}
            {tableRequests.length > 0 && <button type="button" onClick={() => onAlerts(table)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-50 px-3 text-left text-sm font-bold text-amber-950 dark:bg-amber-950/25 dark:text-amber-100"><span>{tableRequests.length} open request{tableRequests.length === 1 ? '' : 's'} · {tableRequests[0].kind === 'waiter' ? 'Call waiter' : tableRequests[0].kind === 'bill' ? 'Bill request' : tableRequests[0].kind === 'water' ? 'Water' : 'Assistance'}<span className="block text-xs font-normal">{staffRequestStatus[tableRequests[0].status]}{tableRequests[0].status === 'pending' && ` · waiting ${requestAgeMinutes(tableRequests[0].created_at)} min`}</span></span><ChevronRight aria-hidden="true" /></button>}
            <button type="button" className={button + ' w-full bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'} onClick={() => onOrders(table)}>{session ? 'Open table orders' : 'Start an order'}<ChevronRight className="ml-2 inline" size={16} aria-hidden="true" /></button>
          </div>
        </article>;
      })}
    </div>}
    {restaurant.role !== 'waiter' && staff && <section className="rounded-3xl border border-[#E2E4DC] bg-white p-4 dark:border-[#354037] dark:bg-[#1A201B] sm:p-5" aria-labelledby="team-load-title"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-extrabold uppercase tracking-wider text-[#8B6B2D] dark:text-[#D6B96D]">Live responsibility</p><h3 id="team-load-title" className="mt-1 font-heading text-lg font-extrabold">Team workload</h3></div><p className="text-xs text-[#687368] dark:text-[#AAB4AA]">Based on assigned sessions and open service requests</p></div>
      {staff.length === 0 ? <p className="mt-3 text-sm text-[#687368] dark:text-[#AAB4AA]">No waiters have joined this team yet.</p> : <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{staff.map(member => <article key={member.id} className="rounded-2xl bg-[#F5F5F0] p-3 dark:bg-[#202720]"><div className="flex items-center justify-between gap-2"><strong className="truncate">{member.display_name || member.email}</strong><span className="rounded-full bg-white px-2 py-1 text-xs font-bold capitalize dark:bg-[#303A32]">{member.availability ?? 'available'}</span></div><p className="mt-2 text-sm">{member.active_sessions ?? 0} active sessions · {member.open_requests} open tasks</p>{(member.overdue_requests ?? 0) > 0 && <p className="mt-1 text-xs font-bold text-amber-800 dark:text-amber-200">{member.overdue_requests} overdue</p>}<p className="mt-1 text-xs text-[#687368] dark:text-[#AAB4AA]">{member.completed_recent ?? 0} requests completed in the last hour · {member.tables.length} assigned tables</p></article>)}</div>}</section>}
  </section>;
}

function FloorMetric({ label, value }: { label: string; value: number | string }) {
  return <div className="min-h-16 min-w-0 rounded-2xl border border-[#E6E2D8] bg-white px-3 py-2 dark:border-[#354037] dark:bg-[#1A201B]">
    <span className="block text-[11px] font-bold uppercase tracking-wide text-[#687368] dark:text-[#AAB4AA]">{label}</span><span className="mt-1 block text-xl font-extrabold">{value}</span>
  </div>;
}
