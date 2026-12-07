import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ClipboardList } from 'lucide-react';
import { formatPrice } from '../../lib/currency';
import { isFeedbackAvailable } from '../../lib/feedback';
import { withTableConnectionDeadline } from '../../lib/tableConnectionDeadline';
import { getCustomerTableOrder, type CustomerTableOrder } from '../../lib/tableOrders';

type CurrentStatus =
  | { kind: 'loading' | 'empty' | 'error' | 'closed-visit' }
  | { kind: 'ready'; order: CustomerTableOrder };

/** The RPC can return the previous closed session; it is not a current table order. */
export function currentCustomerOrderStatus(order: CustomerTableOrder | null, openedSession: string | null = null): CurrentStatus {
  if (openedSession && order?.session_status === 'closed' && order.session_id === openedSession &&
      order.batches.some(batch => batch.status === 'served')) return { kind: 'closed-visit' };
  return order?.session_status === 'open' && order.batches.length
    ? { kind: 'ready', order }
    : { kind: 'empty' };
}

const labels: Record<string, string> = {
  submitted: 'Waiting for restaurant', confirmed: 'Confirmed', served: 'Served', cancelled: 'Cancelled',
};

export function CustomerOrderStatusContent({ status, feedbackAvailable = false }: { status: CurrentStatus; feedbackAvailable?: boolean }) {
  if (status.kind === 'loading') return <p role="status">Checking your table order…</p>;
  if (status.kind === 'error') return <p role="status">Couldn’t check your table order. Try refreshing.</p>;
  if (status.kind === 'empty') return <p role="status">No current order is visible in this browser for this table.</p>;
  if (status.kind === 'closed-visit') return <div role="status" className="space-y-2">
    <p className="font-semibold">Your table visit has closed.</p>
    <p>Closing the table does not verify payment or award loyalty stamps.</p>
    {feedbackAvailable && <a className="inline-flex min-h-11 items-center rounded-lg border border-current/30 px-3 font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2"
      href="#restaurant-feedback">Find private visit feedback</a>}
  </div>;
  if (status.kind !== 'ready') return null;
  const active = status.order.batches.filter(batch => batch.status !== 'cancelled');
  const itemCount = active.reduce((sum, batch) => sum + batch.lines.reduce((n, line) => n + line.quantity, 0), 0);
  const pending = active.filter(batch => batch.status === 'submitted').length;
  return <>
    <p className="font-semibold">{itemCount} {itemCount === 1 ? 'item' : 'items'} across {active.length} active {active.length === 1 ? 'batch' : 'batches'}{pending > 0 ? ` · ${pending} awaiting confirmation` : ''}</p>
    <p className="text-xs text-[#526057] dark:text-[#ABB7AB]">Estimated total, not your final bill: <strong>{formatPrice(status.order.estimated_total)}</strong></p>
    <ul className="space-y-2">{status.order.batches.map(batch => <li key={batch.id} className="rounded-xl border border-current/20 p-3">
      <p className="font-semibold">Batch {batch.batch_no} · {labels[batch.status] ?? 'Status unavailable'} <span className="font-normal">· {formatPrice(batch.estimated_total)}</span></p>
      <ul className="mt-1 list-inside list-disc">{batch.lines.map(line => <li key={line.id}>{line.quantity} × {line.name}</li>)}</ul>
    </li>)}</ul>
  </>;
}

/** An explicit read-only status view, available even after the local cart empties. */
export default function CustomerOrderStatus({ code, table }: { code: string; table: string }) {
  const headingId = useId();
  const contentId = useId();
  const [expanded, setExpanded] = useState(false);
  const observedSession = useRef<{code:string;table:string;id:string}|null>(null);
  const feedbackScope = JSON.stringify([code,table]);
  const [feedbackScopeChecked,setFeedbackScopeChecked] = useState<string|null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<CurrentStatus>({ kind: 'loading' });
  useEffect(() => {
    if (!expanded) return;
    const control = new AbortController();
    let busy = false;
    setStatus({ kind: 'loading' });
    const refresh = async () => {
      if (busy || document.hidden || control.signal.aborted) return;
      busy = true;
      try {
        const order = await withTableConnectionDeadline(signal => getCustomerTableOrder(code, table, signal), control.signal);
        if (!control.signal.aborted) {
          if (order?.session_status === 'open' && order.batches.length > 0 && order.session_id) {
            observedSession.current = {code,table,id:order.session_id};
          }
          const previous = observedSession.current;
          setStatus(currentCustomerOrderStatus(order, previous?.code === code && previous.table === table ? previous.id : null));
        }
      } catch {
        if (!control.signal.aborted) setStatus({ kind: 'error' });
      } finally { busy = false; }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10000);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      control.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [expanded, code, table, attempt]);
  useEffect(() => {
    if (!expanded || status.kind !== 'closed-visit' || feedbackScopeChecked === feedbackScope) return;
    let live = true;
    void isFeedbackAvailable(code).then(enabled => {
      if (live && enabled) setFeedbackScopeChecked(feedbackScope);
    }).catch(() => { /* Menu feedback is optional; closing the visit does not depend on it. */ });
    return () => { live = false; };
  }, [expanded, status.kind, code, feedbackScope, feedbackScopeChecked]);
  return <section aria-labelledby={headingId} className={expanded ? 'basis-full min-w-0' : 'min-w-0'}>
    <h2 id={headingId} className="sr-only">Table {table} order status</h2>
    <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#D9C99F] bg-[#FAF6E9] px-3 text-sm font-semibold text-[#253B31] hover:bg-[#F6E8C3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:border-[#59634B] dark:bg-[#242D26] dark:text-[#F5E5B9] dark:hover:bg-[#323E33] dark:focus-visible:outline-[#EBCB81]"
      aria-label={expanded ? 'Hide table order status' : 'View table order status'} aria-expanded={expanded} aria-controls={contentId}
      onClick={() => setExpanded(value => !value)}>
      <ClipboardList aria-hidden="true" className="size-4 shrink-0" />
      <span>{expanded ? 'Hide order' : 'Table order'}</span>
      <ChevronDown aria-hidden="true" className={`size-4 shrink-0 ${expanded ? 'rotate-180' : ''}`} />
    </button>
    <div id={contentId} hidden={!expanded} className="mt-2 space-y-2 rounded-xl border border-[#E6E2D8] bg-[#FAF8F3] p-3 text-sm dark:border-[#455145] dark:bg-[#1A201B]">
      {expanded && <CustomerOrderStatusContent status={status} feedbackAvailable={feedbackScopeChecked === feedbackScope} />}
      {expanded && status.kind === 'error' && <button type="button" className="min-h-11 rounded-md border border-current/30 px-3 font-semibold"
        onClick={() => setAttempt(value => value + 1)}>Refresh order status</button>}
    </div>
  </section>;
}
