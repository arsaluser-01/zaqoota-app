import { selectOverviewTickets } from './staffOverviewTickets';
import { FixedBundleOrderDetails } from './FixedBundleOrderDetails';
import {usePreserveWaiterCardFocus} from './usePreserveWaiterCardFocus';
import AttentionLane from './AttentionLane';
import {laneForOrder,orderLanes} from './waiterAttention';
import StaffVisitBill from './StaffVisitBill';
import type { ReactNode } from 'react';
import type { StaffTableData } from './StaffTableOverview';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { guestPalettes, parseGuestPalette, type GuestPalette } from '../../lib/guestPalette';
import { formatPrice } from '../../lib/currency';
import { createOrderQueueRefreshGate } from '../../lib/orderQueueRefresh';
import type { TableOrderBatch } from '../../lib/tableOrders';
import type { ServiceRole } from './service';
import { button, requestAgeMinutes } from './service';
import StaffAssistedOrder from './StaffAssistedOrder';
import { summarizeStaffNewOrders, type NewOrderTable } from './staffNewOrders';
import { staffOrderStatus, staffSessionGroups } from './staffWorkspace';

type StaffSession = { id: string; table_key: string; status: 'open' | 'closed'; opened_at: string; estimated_total: number; bill_state?: 'available'|'requested'|'issued'|'needs_review'|'paid'|'closed_unpaid'|null };
type StaffQueue = { orders: TableOrderBatch[]; sessions: StaffSession[]; waiter_can_close_visits?: boolean };

type OverviewPresentation = {
  mode: 'board' | 'tables'; tables: string[]; table: string;
  renderTables: (data: StaffTableData | null, connection: string, renderTickets: (table: string) => ReactNode) => ReactNode;
};

type QueueProps = { overview?: OverviewPresentation; restaurant: string; role: ServiceRole; tableScope?: string; coverageRevision?: number; showQueue?: boolean; onNewOrders?: (tables: NewOrderTable[]) => void };

export function classifyWaiterOrderRows<T extends Pick<TableOrderBatch, 'status'>>(orders: readonly T[], sessionStatus: StaffSession['status']) {
  const toConfirm: T[] = [];
  const toServe: T[] = [];
  const orderHistory: T[] = [];
  for (const order of orders) {
    if (sessionStatus === 'open' && order.status === 'submitted') toConfirm.push(order);
    else if (sessionStatus === 'open' && order.status === 'confirmed') toServe.push(order);
    else orderHistory.push(order);
  }
  return { toConfirm, toServe, orderHistory };
}

export default function StaffOrderQueue(props: QueueProps) {
  return <ScopedStaffOrderQueue key={JSON.stringify([props.restaurant, props.role])} {...props} />;
}

function ScopedStaffOrderQueue({ restaurant, role, tableScope = '', coverageRevision, showQueue = true, onNewOrders, overview }: QueueProps) {
  const [channel, setChannel] = useState<'all' | 'dine_in'>('all');
  const [palette, setPalette] = useState<GuestPalette>('olive');
  const [queue, setQueue] = useState<StaffQueue | null>(null);
  const [connection, setConnection] = useState('Loading orders…');
  const [notice, setNotice] = useState('');
  const [openBill, setOpenBill] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState<string | null>(null);
  const seenCoverageRevision=useRef(coverageRevision);
  const wasShowingQueue = useRef(showQueue);
  const [busy, setBusy] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [refreshGate] = useState(createOrderQueueRefreshGate);
  const active = useRef(false);
  const actionPhase = useRef<'writing' | 'verifying' | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [canRetry, setCanRetry] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const manualRetry = useRef(false);
  const retryButton = useRef<HTMLButtonElement>(null);
  const refreshStatus = useRef<HTMLParagraphElement>(null);
  const finishRetry = useCallback(() => {
    if (retryButton.current && document.activeElement === retryButton.current) refreshStatus.current?.focus();
    setCanRetry(false);
  }, []);
  const isSupervisor = role === 'owner' || role === 'manager';
  const {root:queueRoot,remember:rememberCard}=usePreserveWaiterCardFocus();

  const refresh = useCallback(async () => {
    if (!supabase || document.hidden || !active.current) return;
    const acceptResult = refreshGate.begin();
    try {
      let { data, error } = await supabase.rpc('foodlantern_staff_order_queue', { p_restaurant: restaurant });
      if (error?.code === 'PGRST202') ({ data, error } = await supabase.rpc('get_staff_order_queue', { p_restaurant: restaurant }));
      if (!active.current || !acceptResult()) return;
      if (error) {
        if (error.code === '42501') {
          setQueue(null);
          onNewOrders?.([]);
          setConnection('Restaurant access unavailable');
          finishRetry();
        } else {
          setCanRetry(true);
          setConnection('Could not refresh orders. Retrying…');
        }
        return;
      }
      if (!Array.isArray(data?.orders) || !Array.isArray(data?.sessions)) {
        setCanRetry(true);
        setConnection('Could not refresh orders. Retrying…');
        return;
      }
      rememberCard();
      setQueue(data as StaffQueue);
      if (onNewOrders) onNewOrders(summarizeStaffNewOrders(data.sessions, data.orders));
      setConnection('Refreshing automatically');
      finishRetry();
      if (actionPhase.current === 'verifying') {
        actionPhase.current = null;
        setVerifying(false);
        setBusy(null);
      }
    } catch {
      if (active.current && acceptResult()) {
        setCanRetry(true);
        setConnection('Could not refresh orders. Retrying…');
      }
    }
  }, [rememberCard, finishRetry, refreshGate, restaurant, onNewOrders]);

  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      refreshGate.invalidate();
    };
  }, [refreshGate]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 15000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [refresh]);

  function startAction(id: string) {
    actionPhase.current = 'writing';
    refreshGate.invalidate();
    setBusy(id);
    setNotice('');
  }

  function verifyAction() {
    if (!active.current) return;
    // A read started before the action settled cannot verify its outcome.
    refreshGate.invalidate();
    actionPhase.current = 'verifying';
    setVerifying(true);
    setConnection('Checking the latest order status…');
    void refresh();
  }

  async function retryRefresh() {
    if (manualRetry.current) return;
    manualRetry.current = true;
    setRetrying(true);
    try { await refresh(); }
    finally {
      manualRetry.current = false;
      if (active.current) setRetrying(false);
    }
  }

  async function transition(batch: TableOrderBatch, action: 'accept' | 'serve' | 'cancel') {
    if (!supabase || actionPhase.current || !active.current) return;
    const reason = reasons[batch.id]?.trim() ?? '';
    if (action === 'cancel' && !reason) { setNotice('Add a brief reason before cancelling this order.'); return; }
    startAction(batch.id);
    try {
      const { data, error } = await supabase.rpc('transition_table_order', {
        p_restaurant: restaurant, p_batch: batch.id, p_action: action, p_reason: action === 'cancel' ? reason : null,
      });
      if (active.current && (error || !data)) setNotice(error?.code === '42501' ? 'You are not assigned to this table.' : 'The order changed or could not be updated. Refreshing…');
    } catch {
      if (active.current) setNotice('Could not confirm the order update. Check the latest order status before retrying.');
    } finally {
      verifyAction();
    }
  }

  async function closeSession(session: StaffSession) {
    if (!supabase || actionPhase.current || !active.current) return;
    startAction(session.id);
    try {
      const { data, error } = await supabase.rpc(isSupervisor ? 'close_table_order_session' : 'foodlantern_waiter_close_visit', { p_restaurant: restaurant, p_session: session.id });
      if (active.current) {
        if (error || !data) setNotice(
          error?.code === '42501' ? 'You no longer have access to close this table.' :
          error?.code === '55P03' ? 'Table coverage is changing. Check the latest status before retrying.' :
          /visit bill/i.test(error?.message ?? '') ? 'Use the visit bill to close this table.' :
          /open orders/i.test(error?.message ?? '') ? 'Serve or cancel open orders before closing this table.' :
          'The visit changed or could not be closed. Checking the latest status…');
        setConfirmClose(null);
      }
    } catch {
      if (active.current) setNotice('Could not confirm the table closure. Check the latest session status before retrying.');
    } finally {
      verifyAction();
    }
  }

  useEffect(() => {
    if (seenCoverageRevision.current!==coverageRevision) {
      seenCoverageRevision.current=coverageRevision;
      void refresh();
    }
  }, [coverageRevision, refresh]);

  useEffect(() => {
    if (showQueue && !wasShowingQueue.current) void refresh();
    wasShowingQueue.current = showQueue;
  }, [showQueue, refresh]);

  const groups = showQueue && queue ? staffSessionGroups(queue.sessions, queue.orders, tableScope) : null;
  function renderCompactOrder(order: TableOrderBatch, actionable: boolean, ticket = false) {
    const pending = order.status === 'submitted';
    const label = pending ? 'To confirm' : order.status === 'confirmed' ? 'To serve' : staffOrderStatus[order.status];
    const tone = pending ? 'bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-100' :
      order.status === 'confirmed' ? 'bg-sky-100 text-sky-950 dark:bg-sky-950/60 dark:text-sky-100' :
      'bg-[#F0F4F1] text-[#3D5346] dark:bg-[#2A342E] dark:text-[#D6E3D8]';
    const primary = pending ? 'Confirm order' : 'Mark served';
    return <li key={order.id} data-order-row={order.id} data-ticket-status={ticket ? order.status : undefined} className={ticket ? "staff-ticket space-y-2 rounded-xl border p-3 shadow-sm" : "space-y-2 py-3"}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h4 className="text-sm font-extrabold">{ticket && <>Table {order.table_key} · </>}Order {order.batch_no}</h4>
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${tone}`}>{label}</span>
        <span className="ml-auto whitespace-nowrap text-sm font-bold tabular-nums">{formatPrice(order.estimated_total)}</span>
      </div>
      {ticket && <p className="text-xs text-[#636D64] dark:text-[#AAB4AA]">
        {order.submitted_by ? 'Entered by staff' : 'Source not recorded'} · <time dateTime={order.created_at}>{new Date(order.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time> · {requestAgeMinutes(order.created_at)} min since placed
      </p>}
      {!ticket && order.submitted_by && <p className="break-words text-xs text-[#636D64] dark:text-[#AAB4AA]">Entered by {order.submitted_by_name || 'restaurant staff'}</p>}
      <ul className="space-y-1 text-sm">{order.lines.map(line => <li key={line.id}>
        <div className="flex items-baseline justify-between gap-2"><span className="min-w-0 break-words">{line.quantity} × {line.name}</span>{(order.lines.length > 1 || line.line_total !== order.estimated_total) && <span className="shrink-0 text-xs tabular-nums">{formatPrice(line.line_total)}</span>}</div>
        <FixedBundleOrderDetails line={line} />
        {line.preparation_note && <span className="mt-0.5 block break-words rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-950 dark:bg-amber-950/35 dark:text-amber-100">Prep: {line.preparation_note}</span>}
      </li>)}</ul>
      {actionable && <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <button type="button" className={button + ' shrink-0 bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'}
          aria-label={`${primary}, order ${order.batch_no}, table ${order.table_key}`}
          disabled={busy !== null} onClick={() => void transition(order, pending ? 'accept' : 'serve')}>
          {busy === order.id && !verifying ? 'Saving…' : primary}
        </button>
        <details name="staff-order-cancellation" className="min-w-0 flex-1 open:basis-full">
          <summary className="flex min-h-11 cursor-pointer items-center rounded-lg px-2 text-sm font-semibold text-rose-700 focus-visible:outline focus-visible:outline-2 dark:text-rose-300">Cancel…<span className="sr-only"> order {order.batch_no}, table {order.table_key}</span></summary>
          <div className="space-y-2 rounded-xl border border-rose-500/30 p-3">
            <label className="block space-y-1 text-xs font-semibold"><span>Reason for cancelling order {order.batch_no}</span>
              <input className="min-h-11 w-full rounded-xl border border-current/25 bg-transparent px-3 text-sm" maxLength={240}
                value={reasons[order.id] ?? ''} onChange={event => setReasons(previous => ({ ...previous, [order.id]: event.target.value }))}
                placeholder="Required for cancellation" />
            </label>
            <button type="button" className={button + ' border-rose-500/40 text-rose-700 dark:text-rose-300'}
              disabled={busy !== null || !reasons[order.id]?.trim()}
              onClick={() => void transition(order, 'cancel')}>Cancel order {order.batch_no}</button>
          </div>
        </details>
      </div>}
      {order.cancellation_reason && <p className="break-words text-xs text-rose-700 dark:text-rose-300">Cancelled: {order.cancellation_reason}</p>}
    </li>;
  }

  const renderSession = ({ session, orders }: { session: StaffSession; orders: TableOrderBatch[] }) => {
    const { toConfirm, toServe, orderHistory } = classifyWaiterOrderRows(orders, session.status);
    const hasOpenOrders = orders.some(order => order.status === 'submitted' || order.status === 'confirmed');
    const waiterCanClose = role === 'waiter' && queue?.waiter_can_close_visits === true &&
      session.status === 'open' && session.bill_state === null && orders.length > 0 && !hasOpenOrders;
      return <article key={session.id} data-waiter-card={session.id} tabIndex={-1} className="space-y-3 rounded-2xl border border-[#E6E2D8] bg-white p-4 dark:border-[#2F3B32] dark:bg-[#1A201B]">
        <header className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wide text-[#636D64] dark:text-[#9BA69C]">Table {session.table_key} · {session.status === 'open' ? 'Active session' : 'Closed session'}</p>
          <p className="text-xs text-[#636D64] dark:text-[#9BA69C]">Opened <time dateTime={session.opened_at}>{new Date(session.opened_at).toLocaleString()}</time></p>
          <p className="text-sm font-bold">{session.status === 'open' ? 'Running estimate' : 'Recorded estimate'}: {formatPrice(session.estimated_total)}</p></div>
          {isSupervisor && session.status === 'open' && <button type="button" className={button} disabled={busy !== null || hasOpenOrders} onClick={() => void closeSession(session)}>
            {busy === session.id && !verifying ? 'Closing…' : 'Close table session'}
          </button>}
        </header>
        {session.bill_state && <div className="space-y-2">
          <button type="button" className={button} aria-expanded={openBill===session.id}
            onClick={()=>setOpenBill(openBill===session.id?null:session.id)}>
            {session.bill_state==='requested'?'Bill requested':session.bill_state==='needs_review'?'Bill needs review':session.bill_state==='paid'?'Payment recorded':'Visit bill'}
          </button>
          {openBill===session.id&&<StaffVisitBill key={session.id} restaurant={restaurant} session={session.id}
            attest={isSupervisor} canIssue={!hasOpenOrders} onChanged={()=>void refresh()}/>}
        </div>}
        {orders.length === 0 && <p className="text-sm text-[#636D64] dark:text-[#9BA69C]">No order batches in this session yet.</p>}
        {(toConfirm.length > 0 || toServe.length > 0) && <ul aria-label="Orders that need action" className="divide-y divide-current/15 border-y border-current/15">
          {toConfirm.map(order => renderCompactOrder(order, true))}
          {toServe.map(order => renderCompactOrder(order, true))}
        </ul>}
        {orderHistory.length > 0 && <details className="rounded-xl border border-current/15 px-3">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">
            Order history ({orderHistory.length})<span className="ml-2 text-xs font-normal">{orderHistory.filter(o => o.status === 'served').length} served · {orderHistory.filter(o => o.status === 'cancelled').length} cancelled</span>
          </summary>
          <ul aria-label="Order history" className="divide-y divide-current/15 border-t border-current/15">
            {orderHistory.map(order => renderCompactOrder(order, false))}
          </ul>
        </details>}
        {waiterCanClose && <div className="space-y-2">
          <button type="button" className={button} disabled={busy !== null}
            aria-expanded={confirmClose === session.id} aria-controls={`waiter-close-${session.id}`} data-waiter-close-opener
            aria-label={`Close visit for Table ${session.table_key}`} onClick={() => setConfirmClose(confirmClose === session.id ? null : session.id)}>Close visit…</button>
          <div id={`waiter-close-${session.id}`} className="space-y-2" hidden={confirmClose !== session.id}>
            <p className="text-xs">Close Table {session.table_key} after the guests are finished. This does not record payment or award a stamp.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} disabled={busy !== null} onClick={event => {
                event.currentTarget.closest('[data-waiter-card]')?.querySelector<HTMLButtonElement>('[data-waiter-close-opener]')?.focus();
                setConfirmClose(null);
              }}>Keep visit open</button>
              <button type="button" className={button} disabled={busy !== null}
                onClick={() => void closeSession(session)}>{busy === session.id ? 'Checking closure…' : `Confirm close Table ${session.table_key}`}</button>
            </div>
          </div>
        </div>}
      </article>;
  };
  if (overview) {
    const tickets = selectOverviewTickets(queue, overview.tables, overview.table);
    const lanes = [
      { status: 'submitted', title: 'To confirm', tone: 'border-amber-200 bg-[#FCF7EA] dark:border-amber-900 dark:bg-amber-950/25' },
      { status: 'confirmed', title: 'To serve', tone: 'border-sky-200 bg-[#F1F7FB] dark:border-sky-900 dark:bg-sky-950/25' },
      { status: 'served', title: 'Served', tone: 'border-emerald-200 bg-[#F0F5EC] dark:border-emerald-900 dark:bg-emerald-950/25' },
    ] as const;
    const renderTickets = (table: string) => {
      const orders = tickets.filter(order => order.table_key === table);
      return orders.length ? <ul aria-label={`Table ${table} tickets`} className="space-y-2">
        {orders.map(order => renderCompactOrder(order, order.status === 'submitted' || order.status === 'confirmed', true))}
      </ul> : <p className="text-sm">{queue ? 'No tickets for this table.' : 'Tickets are unavailable.'}</p>;
    };
    return <section ref={queueRoot} aria-label="Staff tickets" className="staff-ticket-workspace space-y-3 rounded-2xl p-2 sm:p-3" data-staff-palette={palette}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div role="group" aria-label="Order channel" aria-describedby="staff-channel-availability" className="flex flex-wrap gap-2">
            <button type="button" className={button + ' staff-ticket-option'} aria-pressed={channel === 'all'} onClick={() => setChannel('all')}>All</button>
            <button type="button" className={button + ' staff-ticket-option'} aria-pressed={channel === 'dine_in'} onClick={() => setChannel('dine_in')}>Dine-in</button>
            <button type="button" className={button + ' staff-ticket-option'} disabled>Takeaway</button>
            <button type="button" className={button + ' staff-ticket-option'} disabled>Delivery</button>
          </div>
          <p id="staff-channel-availability" className="staff-ticket-muted mt-1 text-xs">Only dine-in tickets appear here. Takeaway and delivery are unavailable in this queue.</p>
        </div>
        <label className="flex flex-wrap items-center gap-2 text-xs font-bold">
          Board palette
          <select className="staff-ticket min-h-11 rounded-lg border px-2" value={palette} onChange={event => setPalette(parseGuestPalette(event.target.value))}>
            {guestPalettes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      </div>
      {overview.mode === 'board' && <p role="status" ref={refreshStatus} tabIndex={-1} className="text-xs">{connection}</p>}
      {canRetry && <button type="button" ref={retryButton} aria-disabled={retrying} className={button} onClick={() => void retryRefresh()}>Retry order refresh</button>}
      {notice && <p role="alert">{notice}</p>}
      {overview.mode === 'tables' ? overview.renderTables(queue, connection, renderTickets) : queue &&
        <div aria-label="Ticket board" className="grid gap-3 xl:grid-cols-3">
          {lanes.map(lane => {
            const rows = tickets.filter(order => order.status === lane.status);
            return <section key={lane.status} aria-label={lane.title} data-ticket-status={lane.status} className={`staff-ticket-lane min-w-0 rounded-2xl border p-3 ${lane.tone}`}>
              <h3 className="mb-2 font-bold">{lane.title} ({rows.length})</h3>
              {rows.length ? <ul className="space-y-2">{rows.map(order => renderCompactOrder(order, lane.status !== 'served', true))}</ul> :
                <p className="text-sm">No tickets</p>}
            </section>;
          })}
        </div>}
    </section>;
  }
  if (!showQueue) return null;

  return <section ref={queueRoot} aria-labelledby="staff-order-queue-title" className="space-y-4">
    <div><div className="flex flex-wrap items-center justify-between gap-2"><h2 id="staff-order-queue-title" data-work-focus-anchor tabIndex={-1} className="font-heading text-lg font-extrabold">{tableScope ? `Table ${tableScope} orders` : 'All table orders'}</h2>
      <button type="button" className={button + ' shrink-0 md:hidden'} onClick={() => {
        const heading = queueRoot.current?.querySelector<HTMLElement>('#assisted-order-title');
        heading?.focus({ preventScroll: true });
        heading?.scrollIntoView({ block: 'start' });
      }}>Build order</button></div>
      <p role="status" ref={refreshStatus} tabIndex={-1} className="mt-1 text-xs text-[#636D64] dark:text-[#9BA69C]">{connection} · Updates check every 15 seconds</p>
      {canRetry && <button type="button" ref={retryButton} aria-disabled={retrying} className={button} onClick={() => void retryRefresh()}>Retry order refresh</button>}
      <p className="mt-1 text-xs text-[#636D64] dark:text-[#9BA69C]">Running totals are estimates; the restaurant POS remains the final bill.</p></div>
    {notice && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm">{notice}</p>}
    {groups && <section className="space-y-3" aria-labelledby="staff-active-sessions">
      <h3 id="staff-active-sessions" className="font-heading font-extrabold">Active sessions</h3>
      {groups.active.length === 0 && <p className="rounded-xl bg-[#F3EFEA] p-4 text-sm dark:bg-[#242D26]">{tableScope ? 'No active session for this table.' : 'No active table sessions.'}</p>}
      {orderLanes.map(lane => {
        const entries=groups.active.filter(entry=>laneForOrder(entry)===lane.id);
        return entries.length>0 && <AttentionLane key={lane.id} title={isSupervisor && lane.id === 'issue' ? 'Payment needs review' : lane.title}
          description={isSupervisor && lane.id === 'issue' ? 'Review the POS mismatch in the visit bill before confirming payment.' : lane.description} tone={lane.tone} count={entries.length}>
          {entries.map(renderSession)}
        </AttentionLane>;
      })}
    </section>}
    {groups && groups.history.length > 0 && <details className="space-y-3 rounded-2xl border border-current/15 p-3">
      <summary className="cursor-pointer font-bold">Recent closed sessions ({groups.history.length})</summary>
      {groups.history.map(renderSession)}
    </details>}
    <StaffAssistedOrder key={JSON.stringify([restaurant, tableScope])} restaurant={restaurant} tableScope={tableScope} onSubmitted={() => void refresh()} />
  </section>;
}
