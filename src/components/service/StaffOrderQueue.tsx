import { countTicketItems, selectOverviewTickets, selectTableVisits } from './staffOverviewTickets';
import { FixedBundleOrderDetails } from './FixedBundleOrderDetails';
import {usePreserveWaiterCardFocus} from './usePreserveWaiterCardFocus';
import StaffVisitBill from './StaffVisitBill';
import type { ReactNode } from 'react';
import type { StaffTableData } from './StaffTableOverview';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatPrice } from '../../lib/currency';
import { createOrderQueueRefreshGate } from '../../lib/orderQueueRefresh';
import { withTableConnectionDeadline } from '../../lib/tableConnectionDeadline';
import type { TableOrderBatch } from '../../lib/tableOrders';
import type { ServiceRole } from './service';
import { button } from './service';
import { kitchenElapsed } from './kitchenElapsed';
import StaffAssistedOrder from './StaffAssistedOrder';
import { summarizeStaffNewOrders, type NewOrderTable } from './staffNewOrders';
import { staffOrderStatus } from './staffWorkspace';

type StaffSession = { id: string; table_key: string; status: 'open' | 'closed'; opened_at: string; estimated_total: number; bill_state?: 'available'|'requested'|'issued'|'needs_review'|'paid'|'closed_unpaid'|null };
type StaffQueue = { orders: TableOrderBatch[]; sessions: StaffSession[]; waiter_can_close_visits?: boolean };

export type StaffOrderFeedHealth = 'loading' | 'ready' | 'retrying' | 'denied';
export type StaffBillAttention = { table: string; status: 'requested' | 'needs_review' };
export function staffBillAttention(sessions: readonly Pick<StaffSession, 'status' | 'table_key' | 'bill_state'>[]): StaffBillAttention[] {
  const rows = new Map<string, StaffBillAttention['status']>();
  for (const session of sessions) {
    if (session.status !== 'open' || (session.bill_state !== 'requested' && session.bill_state !== 'needs_review')) continue;
    if (rows.get(session.table_key) !== 'needs_review') rows.set(session.table_key, session.bill_state);
  }
  return [...rows].map(([table, status]) => ({ table, status }));
}

type OverviewPresentation = {
  mode: 'board' | 'tables'; tables: string[]; table: string;
  renderTables: (data: StaffTableData | null, connection: string, renderTickets: (table: string) => ReactNode) => ReactNode;
};

type QueueProps = { overview?: OverviewPresentation; feedRetry?: number; restaurant: string; role: ServiceRole; tableScope?: string; coverageRevision?: number; showQueue?: boolean; onNewOrders?: (tables: NewOrderTable[]) => void; onBillAttention?: (tables: StaffBillAttention[]) => void; onFeedHealth?: (health: StaffOrderFeedHealth) => void };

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

export function canCloseCancelledVisit(
  isSupervisor: boolean,
  session: Pick<StaffSession, 'status' | 'bill_state'>,
  orders: readonly Pick<TableOrderBatch, 'status'>[],
): boolean {
  return isSupervisor && session.status === 'open'
    && (session.bill_state === 'available' || session.bill_state === 'requested')
    && orders.length > 0 && orders.every(order => order.status === 'cancelled');
}

export default function StaffOrderQueue(props: QueueProps) {
  return <ScopedStaffOrderQueue key={JSON.stringify([props.restaurant, props.role])} {...props} />;
}

function ScopedStaffOrderQueue({ restaurant, role, tableScope = '', coverageRevision, showQueue = true, onNewOrders, onBillAttention, onFeedHealth, overview, feedRetry }: QueueProps) {
  const isOverviewVisible = Boolean(overview);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!isOverviewVisible) return;
    let timer: number | undefined;
    function syncClock() {
      window.clearInterval(timer);
      if (document.hidden) return;
      setNow(Date.now());
      timer = window.setInterval(() => setNow(Date.now()), 1000);
    }
    syncClock();
    document.addEventListener('visibilitychange', syncClock);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', syncClock); };
  }, [isOverviewVisible]);
  const [queue, setQueue] = useState<StaffQueue | null>(null);
  const [connection, setConnection] = useState('Loading orders…');
  const [notice, setNotice] = useState('');
  const [openBill, setOpenBill] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState<string | null>(null);
  const [confirmPhone, setConfirmPhone] = useState<string | null>(null);
  const seenCoverageRevision=useRef(coverageRevision);
  const wasShowingQueue = useRef(showQueue);
  const [busy, setBusy] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [refreshGate] = useState(createOrderQueueRefreshGate);
  const active = useRef(false);
  const currentRead = useRef<AbortController | null>(null);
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
    currentRead.current?.abort();
    const request = new AbortController();
    currentRead.current = request;
    const client = supabase;
    try {
      const { data, error } = await withTableConnectionDeadline(async signal => {
        const args = { p_restaurant: restaurant };
        const modern = await client.rpc('foodlantern_staff_order_queue', args).abortSignal(signal);
        return modern.error?.code === 'PGRST202' && !signal.aborted
          ? client.rpc('get_staff_order_queue', args).abortSignal(signal)
          : modern;
      }, request.signal, 10000);
      if (!active.current || !acceptResult()) return;
      if (error) {
        if (error.code === '42501') {
          onFeedHealth?.('denied');
          setQueue(null);
          onNewOrders?.([]);
          onBillAttention?.([]);
          setConnection('Restaurant access unavailable');
          finishRetry();
        } else {
          onFeedHealth?.('retrying');
          setCanRetry(true);
          setConnection('Could not refresh orders. Retrying…');
        }
        return;
      }
      if (!Array.isArray(data?.orders) || !Array.isArray(data?.sessions)) {
        onFeedHealth?.('retrying');
          setCanRetry(true);
        setConnection('Could not refresh orders. Retrying…');
        return;
      }
      rememberCard();
      setQueue(data as StaffQueue);
      if (onNewOrders) onNewOrders(summarizeStaffNewOrders(data.sessions, data.orders));
      onBillAttention?.(staffBillAttention(data.sessions));
      onFeedHealth?.('ready');
      setConnection('Refreshing automatically');
      finishRetry();
      if (actionPhase.current === 'verifying') {
        actionPhase.current = null;
        setVerifying(false);
        setBusy(null);
      }
    } catch {
      if (!request.signal.aborted && active.current && acceptResult()) {
        onFeedHealth?.('retrying');
          setCanRetry(true);
        setConnection('Could not refresh orders. Retrying…');
      }
    } finally {
      if (currentRead.current === request) currentRead.current = null;
    }
  }, [rememberCard, finishRetry, refreshGate, restaurant, onNewOrders, onBillAttention, onFeedHealth]);

  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      currentRead.current?.abort();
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
  }, [refresh, feedRetry]);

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

  async function closeSession(session: StaffSession, cancelledVisit = false) {
    if (!supabase || actionPhase.current || !active.current) return;
    startAction(session.id);
    try {
      const method = isSupervisor
        ? (cancelledVisit ? 'foodlantern_close_cancelled_visit' : 'close_table_order_session')
        : 'foodlantern_waiter_close_visit';
      const { data, error } = await supabase.rpc(method, { p_restaurant: restaurant, p_session: session.id });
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

  async function allowNewPhone(session: StaffSession) {
    if (!supabase || actionPhase.current || !active.current) return;
    startAction(session.id);
    try {
      const { data, error } = await supabase.rpc('allow_new_table_phone', { p_restaurant: restaurant, p_session: session.id });
      if (active.current) {
        setNotice(error ? 'Could not change the phone for this table. Try again.'
          : data ? `The next phone to order at Table ${session.table_key} can use it. The old phone is disconnected.`
          : `No guest phone is using Table ${session.table_key}. Any phone at the table can order.`);
        setConfirmPhone(null);
      }
    } catch {
      if (active.current) setNotice('Could not confirm the phone change. It is safe to try again.');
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

  function renderOrderItems(order: TableOrderBatch) {
    return <ul className="space-y-1 text-sm">{order.lines.map(line => <li key={line.id}>
        <div className="flex items-baseline justify-between gap-2"><span className="flex min-w-0 items-baseline gap-2"><span className="shrink-0 rounded-md bg-[#E6EDDF] px-2 py-0.5 font-bold tabular-nums text-olive-deep dark:bg-[#303B2B] dark:text-brass-light">{line.quantity}×</span><span className="min-w-0 break-words font-bold [overflow-wrap:anywhere]">{line.name}</span></span>{(order.lines.length > 1 || line.line_total !== order.estimated_total) && <span className="shrink-0 text-xs tabular-nums">{formatPrice(line.line_total)}</span>}</div>
        <div className="text-[#496275] dark:text-[#B0D9F3]"><FixedBundleOrderDetails line={line} /></div>
        {line.preparation_note && <span className="mt-0.5 block break-words rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-950 dark:bg-amber-950/35 dark:text-amber-100">Prep: {line.preparation_note}</span>}
      </li>)}</ul>;
  }

  function renderHistoryOrder(order: TableOrderBatch, showTable: boolean) {
    const elapsed = kitchenElapsed(order, now);
    const placedAt = Number.isFinite(Date.parse(order.created_at));
    return <li key={order.id} data-order-row={order.id} className="min-w-0">
      <details className="min-w-0">
        <summary className="min-h-11 cursor-pointer rounded-lg px-2 py-2.5 text-sm focus-visible:outline focus-visible:outline-2">
          <span className="inline-flex max-w-full flex-wrap items-baseline gap-x-3 gap-y-1 align-middle">
            <strong>Order {order.batch_no}</strong>
            <span className="text-xs font-semibold">{staffOrderStatus[order.status]}</span>
            <span className="text-xs">{countTicketItems(order.lines)} {countTicketItems(order.lines) === 1 ? 'item' : 'items'}</span>
            <span className="whitespace-nowrap font-bold tabular-nums">{formatPrice(order.estimated_total)}</span>
          </span>
        </summary>
        <div className="min-w-0 space-y-2 px-2 pb-3">
          <p className="text-xs text-ink-muted dark:text-[#AAB4AA]">
            {showTable ? `Table ${order.table_key} · ` : ''}{placedAt ? <>Placed <time dateTime={order.created_at}>{new Date(order.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></> : 'Placed time unavailable'}
            {elapsed ? ` · ${elapsed.text} ${elapsed.label.toLowerCase()}` : ''}
            {order.submitted_by && ' · Entered by staff'}
          </p>
          {renderOrderItems(order)}
          {order.cancellation_reason && <p className="break-words text-xs text-rose-700 dark:text-rose-300">Cancelled: {order.cancellation_reason}</p>}
        </div>
      </details>
    </li>;
  }

  function renderCompactOrder(order: TableOrderBatch, actionable: boolean, ticket = false) {
    const pending = order.status === 'submitted';
    const label = pending ? 'To confirm' : order.status === 'confirmed' ? 'To serve' : staffOrderStatus[order.status];
    const tone = pending ? 'bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-100' :
      order.status === 'confirmed' ? 'bg-sky-100 text-sky-950 dark:bg-sky-950/60 dark:text-sky-100' :
      'bg-[#F0F4F1] text-[#3D5346] dark:bg-[#2A342E] dark:text-[#D6E3D8]';
    const elapsed = kitchenElapsed(order, now);
    const placedAt = Number.isFinite(Date.parse(order.created_at));
    const primary = pending ? 'Confirm order' : 'Mark served';
    return <li key={order.id} data-order-row={order.id} data-ticket-status={ticket ? order.status : undefined} data-ticket-age={ticket ? elapsed?.tone : undefined} className={ticket ? "staff-ticket space-y-2 rounded-xl border p-3 shadow-sm" : "space-y-2 py-3"}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h4 className="text-base font-extrabold">Order {order.batch_no}</h4>
        {ticket && <span className="staff-ticket-age ml-auto flex flex-wrap items-baseline gap-1.5 text-xs font-semibold">
          {elapsed ? <><span className="text-base font-extrabold tabular-nums">{elapsed.text}</span><span>{elapsed.label}</span>{elapsed.tone === 'late' ? <span>· Long wait</span> : elapsed.tone === 'watch' ? <span>· Waiting</span> : null}</> : 'Timer unavailable'}
        </span>}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {ticket && <><span className="rounded-md bg-[#E6EDDF] px-1.5 py-0.5 font-bold text-olive-deep dark:bg-[#303B2B] dark:text-brass-light">Dine-in</span><span>Table {order.table_key}</span></>}
        <span className={`rounded-full px-2 py-0.5 font-bold ${tone}`}>{label}</span>
        <span className="ml-auto whitespace-nowrap font-bold tabular-nums">{formatPrice(order.estimated_total)}</span>
      </div>
      {ticket && <p className="text-xs text-ink-muted dark:text-[#AAB4AA]">
        {placedAt ? <>Placed <time dateTime={order.created_at}>{new Date(order.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></> : 'Placed time unavailable'}
        {order.submitted_by && ' · Entered by staff'}
      </p>}
      {ticket && <p className="text-xs font-semibold">{order.lines.length} {order.lines.length === 1 ? 'dish line' : 'dish lines'} · {countTicketItems(order.lines)} {countTicketItems(order.lines) === 1 ? 'item' : 'items'}</p>}
      {!ticket && order.submitted_by && <p className="break-words text-xs text-ink-muted dark:text-[#AAB4AA]">Entered by {order.submitted_by_name || 'restaurant staff'}</p>}
      {renderOrderItems(order)}
      {actionable && <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <button type="button" className={button + ' shrink-0 bg-olive-deep text-white dark:bg-brass dark:text-night-base'}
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
    const visitOpen = session.status === 'open';
    const canShowCheckout = Boolean(session.bill_state) || waiterCanClose || (isSupervisor && visitOpen);
    const closeCancelled = canCloseCancelledVisit(isSupervisor, session, orders);
    return <article key={session.id} data-waiter-card={session.id} tabIndex={-1} className="min-w-0 space-y-3">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-current/15 pb-2">
        <h4 className="font-heading font-extrabold">{visitOpen ? 'Current visit' : 'Closed visit'}</h4>
        <p className="text-xs text-ink-muted dark:text-cream-muted">
          Opened <time dateTime={session.opened_at}>{new Date(session.opened_at).toLocaleString()}</time>
        </p>
      </header>
      <div className={`grid min-w-0 items-start gap-3 ${canShowCheckout ? 'xl:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]' : ''}`}>
        <div className="min-w-0 space-y-3">
          {visitOpen && <section className="min-w-0 space-y-2" aria-label="Active tickets">
            <h5 className="font-bold">Active tickets</h5>
            {(toConfirm.length > 0 || toServe.length > 0) ? <ul aria-label="Orders that need action" className="grid min-w-0 items-start gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))]">
              {toConfirm.map(order => renderCompactOrder(order, true, true))}
              {toServe.map(order => renderCompactOrder(order, true, true))}
            </ul> : <p className="text-sm">No tickets waiting for confirmation or service.</p>}
          </section>}
        </div>
        {canShowCheckout ? <section aria-label="Visit checkout" className="min-w-0 space-y-2 rounded-xl border border-current/15 p-3">
          <h5 className="font-bold">Checkout</h5>
          <p className="text-sm">{visitOpen ? 'Running estimate' : 'Recorded estimate'}: <strong className="tabular-nums">{formatPrice(session.estimated_total)}</strong></p>
        {closeCancelled && <div className="space-y-2">
          <p className="text-sm">All orders were cancelled. There is no bill to pay.</p>
          <button type="button" className={button} disabled={busy !== null}
            aria-expanded={confirmClose === session.id} aria-controls={`cancelled-close-${session.id}`}
            onClick={() => setConfirmClose(confirmClose === session.id ? null : session.id)}>Close visit without payment</button>
          <div id={`cancelled-close-${session.id}`} className="space-y-2" hidden={confirmClose !== session.id}>
            <p className="text-xs">Free Table {session.table_key}. This does not record payment or award a stamp.</p>
            <button type="button" className={button} disabled={busy !== null}
              onClick={() => void closeSession(session, true)}>{busy === session.id ? 'Checking closure…' : `Confirm close Table ${session.table_key}`}</button>
          </div>
        </div>}
        {session.bill_state && !closeCancelled && <div className="space-y-2">
          <button type="button" className={button} aria-expanded={openBill===session.id}
            onClick={()=>setOpenBill(openBill===session.id?null:session.id)}>
            {session.bill_state==='requested'?'Bill requested':session.bill_state==='needs_review'?'Bill needs review':session.bill_state==='paid'?'Payment recorded':'Visit bill'}
          </button>
          {openBill===session.id&&<StaffVisitBill key={session.id} restaurant={restaurant} session={session.id}
            attest={isSupervisor} canIssue={!hasOpenOrders} onChanged={()=>void refresh()}/>}
        </div>}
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
          {isSupervisor && visitOpen && !session.bill_state && <div className="space-y-1">
            <button type="button" className={button} disabled={busy !== null || hasOpenOrders} onClick={() => void closeSession(session)}>
              {busy === session.id && !verifying ? 'Closing…' : 'Close table session'}
            </button>
            {hasOpenOrders && <p className="text-xs">Serve or cancel open tickets before closing the visit.</p>}
          </div>}
          {isSupervisor && visitOpen && <div className="space-y-2">
            <button type="button" className={button} disabled={busy !== null}
              aria-expanded={confirmPhone === session.id} aria-controls={`new-phone-${session.id}`}
              onClick={() => setConfirmPhone(confirmPhone === session.id ? null : session.id)}>Allow a new phone…</button>
            <div id={`new-phone-${session.id}`} className="space-y-2" hidden={confirmPhone !== session.id}>
              <p className="text-xs">Use this if the guest’s phone is lost or off, or a stranger ordered. That phone loses Table {session.table_key} until this visit closes. Orders and the bill stay. Cancel any order that is not from the table.</p>
              <button type="button" className={button} disabled={busy !== null}
                onClick={() => void allowNewPhone(session)}>{busy === session.id ? 'Saving…' : `Disconnect the phone at Table ${session.table_key}`}</button>
            </div>
          </div>}
        </section> : <p className="text-sm">{visitOpen ? 'Running estimate' : 'Recorded estimate'}: <strong className="tabular-nums">{formatPrice(session.estimated_total)}</strong></p>}
      </div>
      <details className="min-w-0 space-y-2 border-t border-current/15 pt-1" aria-label="Order history">
            <summary className="min-h-11 cursor-pointer py-2 font-bold">Order history ({orderHistory.length})</summary>
            {orderHistory.length > 0 ? <ul aria-label="Past orders" className="min-w-0 divide-y divide-current/15 border-y border-current/15">
              {orderHistory.map(order => renderHistoryOrder(order, !visitOpen))}
            </ul> : <p className="text-sm">No orders in history for this visit.</p>}
          </details>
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
      const visits = selectTableVisits(queue, overview.tables, table);
      if (!visits) return null;
      if (!visits.active.length && !visits.history.length) return <p className="text-sm">No current or recent visits for this table.</p>;
      return <>
        {visits.active.map(renderSession)}
        {visits.history.length > 0 && <details open={visits.history.some(({ session }) => session.id === openBill) || undefined}
          className="min-w-0 space-y-3 border-t border-current/15 pt-2">
          <summary className="min-h-11 cursor-pointer rounded-lg py-2 font-bold focus-visible:outline focus-visible:outline-2">Recent closed visits ({visits.history.length})</summary>
          <div className="mt-2 space-y-3">{visits.history.map(renderSession)}</div>
        </details>}
      </>;
    };
    return <section ref={queueRoot} aria-label="Staff tickets" className="staff-ticket-workspace space-y-3">
      {overview.mode === 'board' && <p className="staff-ticket-muted text-xs">Dine-in tickets only. Check your separate ordering channel for takeaway and delivery.</p>}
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
    <div><div className="flex flex-wrap items-center justify-between gap-2"><h2 id="staff-order-queue-title" data-work-focus-anchor tabIndex={-1} className="font-heading text-lg font-extrabold">{tableScope ? `Build order for Table ${tableScope}` : 'Build an order'}</h2>
      <button type="button" className={button + ' shrink-0 md:hidden'} onClick={() => {
        const heading = queueRoot.current?.querySelector<HTMLElement>('#assisted-order-title');
        heading?.focus({ preventScroll: true });
        heading?.scrollIntoView({ block: 'start' });
      }}>Build order</button></div>
      <p role="status" ref={refreshStatus} tabIndex={-1} className="mt-1 text-xs text-ink-muted dark:text-cream-muted">{connection} · Updates check every 15 seconds</p>
      {canRetry && <button type="button" ref={retryButton} aria-disabled={retrying} className={button} onClick={() => void retryRefresh()}>Retry order refresh</button>}
      <p className="mt-1 text-xs text-ink-muted dark:text-cream-muted">Running totals are estimates; the restaurant POS remains the final bill.</p></div>
    {notice && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm">{notice}</p>}
    <StaffAssistedOrder key={JSON.stringify([restaurant, tableScope])} restaurant={restaurant} tableScope={tableScope} onSubmitted={() => void refresh()} />
  </section>;
}
