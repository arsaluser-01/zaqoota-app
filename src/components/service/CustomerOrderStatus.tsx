import { useEffect, useId, useState } from 'react';
import { formatPrice } from '../../lib/currency';
import { withTableConnectionDeadline } from '../../lib/tableConnectionDeadline';
import { getCustomerTableOrder, type CustomerTableOrder } from '../../lib/tableOrders';

type CurrentStatus =
  | { kind: 'loading' | 'empty' | 'error' }
  | { kind: 'ready'; order: CustomerTableOrder };

/** The RPC can return the previous closed session; it is not a current table order. */
export function currentCustomerOrderStatus(order: CustomerTableOrder | null): CurrentStatus {
  return order?.session_status === 'open' && order.batches.length
    ? { kind: 'ready', order }
    : { kind: 'empty' };
}

const labels: Record<string, string> = {
  submitted: 'Waiting for restaurant', confirmed: 'Confirmed', served: 'Served', cancelled: 'Cancelled',
};

export function CustomerOrderStatusContent({ status }: { status: CurrentStatus }) {
  if (status.kind === 'loading') return <p role="status">Checking your table order…</p>;
  if (status.kind === 'error') return <p role="status">Couldn’t check your table order. Try refreshing.</p>;
  if (status.kind === 'empty') return <p role="status">No current order is visible in this browser for this table.</p>;
  if (status.kind !== 'ready') return null;
  return <>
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
        if (!control.signal.aborted) setStatus(currentCustomerOrderStatus(order));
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
  return <section aria-labelledby={headingId} className="rounded-xl border border-[#D9C99F] bg-white p-3 dark:border-[#455145] dark:bg-[#1A201B]">
    <h2 id={headingId} className="sr-only">Table {table} order status</h2>
    <button type="button" className="min-h-11 rounded-md px-2 text-sm font-semibold underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      aria-expanded={expanded} aria-controls={contentId} onClick={() => setExpanded(value => !value)}>
      {expanded ? 'Hide table order status' : 'View table order status'}
    </button>
    <div id={contentId} hidden={!expanded} className="space-y-2 px-2 pb-2 text-sm">
      {expanded && <CustomerOrderStatusContent status={status} />}
      {expanded && status.kind === 'error' && <button type="button" className="min-h-11 rounded-md border border-current/30 px-3 font-semibold"
        onClick={() => setAttempt(value => value + 1)}>Refresh order status</button>}
    </div>
  </section>;
}
