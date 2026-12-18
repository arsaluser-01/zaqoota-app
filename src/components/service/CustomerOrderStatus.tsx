import { FixedBundleOrderDetails } from './FixedBundleOrderDetails';
import { useMenuCopy } from '../../lib/menuCopy';
import { openMenuRewards } from '../MenuVisitShortcuts';
import CustomerVisitBill from './CustomerVisitBill';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ClipboardList } from 'lucide-react';
import { formatPrice } from '../../lib/currency';
import { withTableConnectionDeadline } from '../../lib/tableConnectionDeadline';
import { getCustomerTableOrder, type CustomerTableOrder } from '../../lib/tableOrders';

type CurrentStatus =
  | { kind: 'loading' | 'empty' | 'error' | 'closed-visit' }
  | { kind: 'ready'; order: CustomerTableOrder };

export type AcknowledgedTableVisit = { sessionId: string; batchIds: readonly string[] };

/** The RPC can return the previous closed session; it is not a current table order. */
export function currentCustomerOrderStatus(
  order: CustomerTableOrder | null,
  openedSession: string | null = null,
  acknowledgedVisit: AcknowledgedTableVisit | null = null,
): CurrentStatus {
  if (order?.session_status === 'closed' && order.batches.some(batch => batch.status === 'served' &&
      ((openedSession && order.session_id === openedSession) ||
        (acknowledgedVisit && acknowledgedVisit.sessionId === order.session_id && acknowledgedVisit.batchIds.includes(batch.id))))) {
    return { kind: 'closed-visit' };
  }
  return order?.session_status === 'open' && order.batches.length
    ? { kind: 'ready', order }
    : { kind: 'empty' };
}

const labels: Record<string, string> = {
  submitted: 'Waiting for restaurant', confirmed: 'Confirmed', served: 'Served', cancelled: 'Cancelled',
};

export function CustomerOrderStatusContent({ status, feedbackAvailable = false, loyaltyAvailable = false, refreshing = false, refreshFailed = false }: { status: CurrentStatus; feedbackAvailable?: boolean; loyaltyAvailable?: boolean; refreshing?: boolean; refreshFailed?: boolean }) {
  const tr = useMenuCopy();
  if (status.kind === 'loading') return <p role="status">{tr("Checking your table order…")}</p>;
  if (status.kind === 'error') return <p role="status">{refreshing ? tr("Checking your table order…") : tr("Couldn’t check your table order. Try refreshing.")}</p>;
  if (status.kind === 'empty') return <p role="status">{tr("No current order is visible in this browser for this table.")}</p>;
  const refreshNotice = refreshFailed
    ? refreshing ? 'Refreshing your table order. Showing the last confirmed status.' : 'Couldn’t refresh your table order. Showing the last confirmed status.'
    : '';
  if (status.kind === 'closed-visit') return <div role="status" className="space-y-2">
    {refreshNotice && <p>{tr(refreshNotice)}</p>}
    <p className="font-semibold">{tr("Your table visit has closed.")}</p>
    <p>{tr("Closing the table does not verify payment or award loyalty stamps.")}</p>
    {loyaltyAvailable && <a className="block font-semibold underline underline-offset-2" href="#restaurant-loyalty" onClick={openMenuRewards}>{tr("Find your loyalty card")}</a>}
    {feedbackAvailable && <a className="inline-flex min-h-11 items-center rounded-lg border border-current/30 px-3 font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2"
      href="#restaurant-feedback" onClick={()=>window.dispatchEvent(new Event('foodlantern:open-visit-feedback'))}>{tr("Leave private visit feedback")}</a>}
  </div>;
  if (status.kind !== 'ready') return null;
  const active = status.order.batches.filter(batch => batch.status !== 'cancelled');
  const itemCount = active.reduce((sum, batch) => sum + batch.lines.reduce((n, line) => n + line.quantity, 0), 0);
  const pending = active.filter(batch => batch.status === 'submitted').length;
  return <>
    {refreshNotice && <p role="status">{tr(refreshNotice)}</p>}
    <p className="font-semibold">{tr('{items} {item} across {batches} active {batch}', {items: itemCount, item: itemCount === 1 ? 'item' : 'items', batches: active.length, batch: active.length === 1 ? 'batch' : 'batches'})}{pending > 0 ? ' · '+tr('{count} awaiting confirmation', {count: pending}) : ''}</p>
    <p className="text-xs text-[#526057] dark:text-[#ABB7AB]">{tr("Estimated total, not your final bill:")} <strong>{formatPrice(status.order.estimated_total)}</strong></p>
    <ul className="space-y-2">{status.order.batches.map(batch => <li key={batch.id} className="rounded-xl border border-current/20 p-3">
      <p className="font-semibold">{tr('Batch {count}', {count: batch.batch_no})} · {tr(labels[batch.status] ?? "Status unavailable")} <span className="font-normal">· {formatPrice(batch.estimated_total)}</span></p>
      {batch.status === 'cancelled' && batch.cancellation_reason?.trim() && <p className="mt-1 text-sm text-rose-700 dark:text-rose-300" dir="auto">{tr('Cancellation reason: {reason}', { reason: batch.cancellation_reason })}</p>}
      <ul className="mt-1 list-inside list-disc">{batch.lines.map(line => <li key={line.id}>{line.quantity} × {line.name}<FixedBundleOrderDetails line={line} /></li>)}</ul>
    </li>)}</ul>
  </>;
}

/** An explicit read-only status view, available even after the local cart empties. */
type Props = { code: string; table: string; feedbackAvailable?: boolean; loyaltyAvailable?: boolean; acknowledgedVisit?: AcknowledgedTableVisit | null; renderToolbar?: (orderButton: ReactNode) => ReactNode };
export default function CustomerOrderStatus({ code, table, feedbackAvailable = false, loyaltyAvailable = false, acknowledgedVisit = null, renderToolbar }: Props) {
  return <ScopedCustomerOrderStatus key={JSON.stringify([code, table])} code={code} table={table}
    feedbackAvailable={feedbackAvailable} loyaltyAvailable={loyaltyAvailable} acknowledgedVisit={acknowledgedVisit} renderToolbar={renderToolbar} />;
}

function ScopedCustomerOrderStatus({ code, table, feedbackAvailable, loyaltyAvailable, acknowledgedVisit, renderToolbar }: Props) {
  const tr = useMenuCopy();
  const headingId = useId();
  const contentId = useId();
  const [expanded, setExpanded] = useState(false);
  const observedSession = useRef<{code:string;table:string;id:string}|null>(null);
  const [readError, setReadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const disclosure = useRef<HTMLButtonElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const refreshNow = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<CurrentStatus>({ kind: 'loading' });
  useEffect(() => {
    if (!expanded) return;
    const control = new AbortController();
    let busy = false;
    setStatus({ kind: 'loading' });
    setReadError(false);
    setRefreshing(false);
    const refresh = async () => {
      if (busy || document.hidden || control.signal.aborted) return;
      busy = true;
      setRefreshing(true);
      try {
        const order = await withTableConnectionDeadline(signal => getCustomerTableOrder(code, table, signal), control.signal);
        if (!control.signal.aborted) {
          if (order?.session_status === 'open' && order.batches.length > 0 && order.session_id) {
            observedSession.current = {code,table,id:order.session_id};
          }
          const previous = observedSession.current;
          const next = currentCustomerOrderStatus(order, previous?.code === code && previous.table === table ? previous.id : null, acknowledgedVisit);
          if (retryButton.current && retryButton.current === document.activeElement) disclosure.current?.focus();
          setStatus(next);
          setReadError(false);
        }
      } catch {
        if (!control.signal.aborted) {
          setStatus(previous => previous.kind === 'ready' || previous.kind === 'closed-visit' ? previous : { kind: 'error' });
          setReadError(true);
        }
      } finally {
        busy = false;
        if (!control.signal.aborted) setRefreshing(false);
      }
    };
    refreshNow.current = () => void refresh();
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10000);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      refreshNow.current = null;
      control.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [expanded, code, table, acknowledgedVisit]);
  const orderPanel = useRef<HTMLDivElement>(null);
  const orderButton = <button type="button" ref={disclosure} className="fl-action-swatch inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 sm:gap-2 rounded-xl border border-[#D9C99F] bg-[#FAF6E9] px-3 text-sm font-semibold text-[#253B31] hover:bg-[#F6E8C3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:border-[#59634B] dark:bg-[#242D26] dark:text-[#F5E5B9] dark:hover:bg-[#323E33] dark:focus-visible:outline-[#EBCB81]"
      aria-label={expanded ? tr("Hide table order status") : tr("View table order status")} aria-expanded={expanded} aria-controls={contentId}
      title={tr("Table order")}
      onClick={event => {
        const keyboard = event.detail === 0;
        setExpanded(value => !value);
        if (!expanded && disclosure.current?.closest('.fl-search-table-actions')) window.requestAnimationFrame(() => {
          const panel = orderPanel.current;
          if (!panel || panel.hidden) return;
          if (keyboard) panel.focus({ preventScroll: true });
          const visibleTop = document.getElementById('menu-category-nav')?.getBoundingClientRect().bottom ?? 0;
          const top = panel.getBoundingClientRect().top;
          if (top < visibleTop || top > window.innerHeight - 72) panel.scrollIntoView({ block: 'start' });
        });
      }}>
      <ClipboardList aria-hidden="true" className="size-4 shrink-0" />
      <span data-table-action-label>{expanded ? tr("Hide order") : tr("Table order")}</span>
      <ChevronDown aria-hidden="true" data-table-action-label className={`size-4 shrink-0 ${expanded ? 'rotate-180' : ''}`} />
    </button>;
  return <section aria-labelledby={headingId} className="min-w-0">
    <h2 id={headingId} className="sr-only">{tr('Table {table} order status', {table})}</h2>
    {renderToolbar ? renderToolbar(orderButton) : orderButton}
    <div id={contentId} ref={orderPanel} tabIndex={-1} hidden={!expanded} className="fl-order-panel fl-card mt-2 space-y-2 rounded-xl border border-[#E6E2D8] bg-[#FAF8F3] p-3 text-sm dark:border-[#455145] dark:bg-[#1A201B]">
      {expanded && <CustomerOrderStatusContent status={status} refreshing={refreshing} refreshFailed={readError}
        feedbackAvailable={!renderToolbar && feedbackAvailable} loyaltyAvailable={!renderToolbar && loyaltyAvailable} />}
      {expanded && (status.kind === 'ready' || status.kind === 'closed-visit') &&
        <CustomerVisitBill code={code} table={table} loyaltyAvailable={Boolean(loyaltyAvailable)} />}
      {expanded && readError && <button type="button" ref={retryButton} aria-disabled={refreshing}
        className="min-h-11 rounded-md border border-current/30 px-3 font-semibold aria-disabled:opacity-50"
        onClick={() => { if (!refreshing) refreshNow.current?.(); }}>{tr("Refresh order status")}</button>}
    </div>
  </section>;
}
