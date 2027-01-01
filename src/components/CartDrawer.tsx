import { useMenuCopy } from '../lib/menuCopy';
import { formatPrice } from '../lib/currency';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { activateModal } from '../lib/modalLifecycle';
import { CartItem } from '../types/cart';
import { calculateCartTotals, remainingSubmittedCartItems, unlistedTableBatchNumber } from '../lib/cart';
import { BundleContents, DisplayOfferPrice } from './MenuOffers';
import { getPosterUrl } from '../lib/supabase';
import { Check, X, ShoppingBag, Plus, Minus, Trash2, Utensils, AlertCircle } from 'lucide-react';
import { OrderProgress } from './service/OrderProgress';
import { fetchPublicOrdering } from '../lib/orderingApi';
import { availableCheckoutModes, checkoutChannel, type ActiveOrdering, type OrderingMode } from '../lib/whatsappOrder';
import { CheckoutMethodPicker, WhatsAppCheckout } from './WhatsAppCheckout';
import { withTableConnectionDeadline } from '../lib/tableConnectionDeadline';
import { tableOrderLimitNotice } from '../lib/tableOrderLimits';
import { getCustomerTableOrder, connectTableOrderSession, submitTableOrder, toTableOrderLines, OrderUnconfirmedError, orderUnconfirmedMessage, type OrderPriceChange, type CustomerTableOrder, type TableOrderBatch } from '../lib/tableOrders';

function SelectionPhoto({ path, name }: { path: string | null | undefined; name: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [path]);
  const url = getPosterUrl(path);
  return url && !failed
    ? <img src={url} alt={name} onError={() => setFailed(true)} className="w-full h-full object-cover" />
    : <Utensils aria-label="Photo unavailable" className="w-5 h-5 text-ink-muted dark:text-cream-muted" />;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  tableId: string | null;
  onUpdateQuantity: (id: string | number, newQuantity: number) => void;
  onClearCart: () => void;
  onAcknowledgeTableOrder: (submitted: readonly CartItem[], receipt: Pick<TableOrderBatch, 'session_id' | 'id'>) => void;
  restaurant?: string;
  restaurantCode?: string;
  cartNotice?: string | null;
  onRefreshOrder?: (code: string) => Promise<string | null>;
  reviewing?: boolean;
  reviewNotice?: string;
  pricesUnverified?: boolean;
  recommendations?: React.ReactNode;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  tableId,
  onUpdateQuantity,
  onClearCart,
  onAcknowledgeTableOrder,
  restaurant,
  restaurantCode,
  cartNotice,
  onRefreshOrder,
  reviewing,
  reviewNotice,
  pricesUnverified = false,
  recommendations,
}) => {
  const tr = useMenuCopy();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreCloseFocus = useRef(false);
  const [orderingState, setOrderingState] = useState<{ code: string; settings: ActiveOrdering | null } | null>(null);
  const [orderingAttempt, setOrderingAttempt] = useState(0);
  const [orderingLoad, setOrderingLoad] = useState<{ code: string; phase: 'loading' | 'ready' | 'error' } | null>(null);
  const [modeChoice, setModeChoice] = useState<{ scope: string; mode: OrderingMode } | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState('');
  const [tableOrder, setTableOrder] = useState<CustomerTableOrder | null>(null);
  const [tableOrderReady, setTableOrderReady] = useState(false);
  const [tableOrderNotice, setTableOrderNotice] = useState('');
  const [sentBatch, setSentBatch] = useState<({ scope: string } & Pick<TableOrderBatch, 'session_id' | 'id' | 'batch_no'>) | null>(null);
  const [tableOrderBusy, setTableOrderBusy] = useState(false);
  // Scope and exact selection of a send without a clear answer. Changing the selection makes it a new order.
  const [unconfirmedOrder, setUnconfirmedOrder] = useState<string | null>(null);
  // The order was stopped, not sent, because these prices differ from what the guest saw.
  const [priceChange, setPriceChange] = useState<{ attempt: string; changes: OrderPriceChange[] } | null>(null);
  const inFlightTable = useRef<string | null>(null);
  const submittedItemsRemaining = useRef<CartItem[]>([]);
  const [tableOrderScope, setTableOrderScope] = useState<string | null>(null);
  const [tableConnectionAttempt, setTableConnectionAttempt] = useState(0);
  const [canRetryTableConnection, setCanRetryTableConnection] = useState(false);
  const scopeKey = JSON.stringify([restaurantCode, tableId]);
  const liveScope = useRef<string | null>(null);
  const mountedScope = useRef<object | null>(null);
  const liveTableRead = useRef<AbortController | null>(null);
  const whatsappReviewSequence = useRef(0);
  const ordering = orderingState && orderingState.code === restaurantCode ? orderingState.settings : null;
  const hasTableQr = Boolean(tableId && restaurantCode && restaurantCode.toLowerCase() !== 'demo');
  const modes = availableCheckoutModes(hasTableQr, ordering);
  const requested = modeChoice?.scope === scopeKey ? modeChoice.mode : null;
  const orderingPhase = !restaurantCode ? 'ready' : orderingLoad?.code === restaurantCode ? orderingLoad?.phase : 'loading';
  const mode = requested ? modes.includes(requested) ? requested : null : modes[0] ?? null;
  const channel = checkoutChannel(mode, hasTableQr, ordering);
  useLayoutEffect(() => () => {
    // An ordering-settings reply belongs to the drawer and method that requested it.
    whatsappReviewSequence.current++;
  }, [isOpen, scopeKey, mode]);
  const showTable = channel === 'table';
  const tableReady = showTable && tableOrderReady && tableOrderScope === scopeKey;
  const runningOrder = showTable && tableOrderScope === scopeKey ? tableOrder : null;
  const sentBatchNumber = unlistedTableBatchNumber(sentBatch, scopeKey, runningOrder);
  // Thank the guest once, only until the restaurant answers or the cart is closed.
  const [justSent, setJustSent] = useState(false);
  const sentStatus = runningOrder?.batches.find(batch => batch.id === sentBatch?.id)?.status ?? 'submitted';
  const sentNotice = sentBatchNumber !== null ? tr("Order batch {count} sent.", { count: sentBatchNumber }) : '';
  useLayoutEffect(() => {
    mountedScope.current = {};
    setSentBatch(null);
    return () => { mountedScope.current = null; };
  }, [scopeKey]);
  useLayoutEffect(() => {
    const controller = new AbortController();
    liveScope.current = isOpen ? scopeKey : null;
    liveTableRead.current = controller;
    return () => {
      liveScope.current = null;
      controller.abort();
    };
  }, [isOpen, scopeKey]);
  useEffect(() => {
    setCheckoutNotice('');
    setJustSent(false);
    if (!isOpen || !restaurantCode) {
      setOrderingLoad(null);
      setOrderingState(null);
      setModeChoice(null);
      return;
    }
    const control = new AbortController();
    setOrderingLoad({ code: restaurantCode, phase: 'loading' });
    void withTableConnectionDeadline(signal => fetchPublicOrdering(restaurantCode, { throwOnError: true, signal }), control.signal)
      .then(settings => {
        if (control.signal.aborted) return;
        setOrderingState({ code: restaurantCode, settings });
        setOrderingLoad({ code: restaurantCode, phase: 'ready' });
      }).catch(() => {
        if (control.signal.aborted) return;
        setOrderingState({ code: restaurantCode, settings: null });
        setOrderingLoad({ code: restaurantCode, phase: 'error' });
      });
    return () => { control.abort(); };
  }, [isOpen, restaurantCode, orderingAttempt]);
  useEffect(() => {
    if (!isOpen || orderingPhase !== 'error') return;
    const retryOnReconnect = () => setOrderingAttempt(attempt => attempt + 1);
    window.addEventListener('online', retryOnReconnect);
    return () => window.removeEventListener('online', retryOnReconnect);
  }, [isOpen, orderingPhase]);
  useEffect(() => {
    setCanRetryTableConnection(false);
    if (!isOpen || !showTable || !restaurantCode || !tableId) {
      setTableOrder(null);
      setTableOrderReady(false);
      setTableOrderScope(null);
      setTableOrderNotice('');
      return;
    }
    let active = true;
    const scope = new AbortController();
    let loading = false;
    let sessionId: string | undefined;
    let connected = false;
    let connectionNotice = true;
    const refresh = async () => {
      if (!active || loading || document.hidden) return;
      loading = true;
      try {
        if (!sessionId) {
          const result = await withTableConnectionDeadline(signal => connectTableOrderSession(restaurantCode, tableId, signal), scope.signal);
          if (!active) return;
          if (result.status !== 'ready') {
            setTableOrderReady(false);
            setTableOrderNotice(result.status === 'in_use'
              ? "Another phone is already ordering for this table. Ask that guest or the staff to add your dishes."
              : "Table ordering is unavailable for this QR code.");
            setCanRetryTableConnection(false);
            connectionNotice = true;
            return;
          }
          connected = true;
          sessionId = result.session_id;
          // A valid QR is ready to send even when the first batch has yet to be placed.
          setTableOrderReady(true);
          if (!sessionId) {
            if (connectionNotice) setTableOrderNotice('');
            connectionNotice = false;
            setCanRetryTableConnection(false);
            return;
          }
        }
        const data = await withTableConnectionDeadline(signal => getCustomerTableOrder(restaurantCode, tableId, signal), scope.signal);
        if (!active) return;
        setTableOrder(data);
        if (!data) {
          // The restaurant moved this table to another phone. Connecting again says so.
          setTableConnectionAttempt(attempt => attempt + 1);
          return;
        }
        sessionId = data.session_status === 'open' ? data.session_id : undefined;
        setTableOrderReady(true);
        if (connectionNotice) setTableOrderNotice('');
        connectionNotice = false;
        setCanRetryTableConnection(false);
      } catch {
        if (active) {
          setTableOrderNotice(connected
            ? "Could not refresh your table order. Check your connection."
            : "Could not connect to this table. Check your connection and try again.");
          connectionNotice = true;
          setCanRetryTableConnection(true);
        }
      } finally { loading = false; }
    };
    setTableOrder(null);
    setTableOrderReady(false);
    setTableOrderScope(scopeKey);
    setTableOrderNotice("Connecting to this table…");
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 10000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      scope.abort();
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [isOpen, showTable, restaurantCode, tableId, tableConnectionAttempt, scopeKey]);
  useEffect(() => {
    if (!isOpen || !dialogRef.current) return;
    return activateModal(dialogRef.current, '[data-cart-close]', '[aria-label="Search dishes"]');
  }, [isOpen]);
  useLayoutEffect(() => {
    if (inFlightTable.current === scopeKey) {
      submittedItemsRemaining.current = remainingSubmittedCartItems(items, submittedItemsRemaining.current);
    }
  }, [items, scopeKey]);
  useLayoutEffect(() => {
    if (restoreCloseFocus.current) { closeRef.current?.focus({ preventScroll: true }); restoreCloseFocus.current = false; }
  }, [items]);
  if (!isOpen) return null;

  const { totalCount, totalAmount } = calculateCartTotals(items);
  const orderLimitNotice = showTable ? tableOrderLimitNotice(items) : null;
  const orderAttempt = JSON.stringify([scopeKey, toTableOrderLines(items)]);
  const orderUnconfirmed = unconfirmedOrder === orderAttempt;
  const priceChanges = priceChange?.attempt === orderAttempt ? priceChange.changes : null;
  // The price list replaces the general notes, and a sent order has nothing left to review.
  const showCartNotes = !priceChanges && !(sentBatch?.scope === scopeKey && !items.length);
  const sending = tableOrderBusy && inFlightTable.current === scopeKey;

  async function reviewOrder(): Promise<string | null> {
    if (!restaurantCode || !onRefreshOrder || !ordering) return tr("WhatsApp ordering is unavailable.");
    const sequence = ++whatsappReviewSequence.current;
    const [latest, notice] = await Promise.all([fetchPublicOrdering(restaurantCode, { throwOnError: true }), onRefreshOrder(restaurantCode)]);
    if (liveScope.current !== scopeKey || sequence !== whatsappReviewSequence.current) return tr("Your checkout changed. Review the current selection.");
    setOrderingState({ code: restaurantCode, settings: latest });
    if (!latest) {
      setCheckoutNotice(tr("WhatsApp ordering is currently unavailable."));
      return tr("WhatsApp ordering is currently unavailable.");
    }
    if (latest.phone !== ordering.phone || latest.modes.join() !== ordering.modes.join()) {
      return tr("The restaurant updated its ordering settings. Review the current options.");
    }
    return notice;
  }

  async function sendTableOrder() {
    const originalScope = mountedScope.current;
    if (!originalScope || !restaurantCode || !tableId || !tableReady || liveScope.current !== scopeKey || !items.length || inFlightTable.current || reviewing || pricesUnverified || orderLimitNotice) return;
    inFlightTable.current = scopeKey;
    submittedItemsRemaining.current = items;
    setSentBatch(null);
    setTableOrderBusy(true);
    setTableOrderNotice(tr("Sending your order to the restaurant…"));
    setUnconfirmedOrder(null);
    setPriceChange(null);
    try {
      const result = await submitTableOrder(restaurantCode, tableId, items, { deferAttemptRelease: true, acceptedPrices: priceChanges ?? [] });
      if (mountedScope.current !== originalScope) return;
      if (result.status === 'price_changed') {
        if (liveScope.current !== scopeKey) return;
        setTableOrderNotice('');
        setPriceChange({ attempt: orderAttempt, changes: result.changes });
        void onRefreshOrder?.(restaurantCode);
        return;
      }
      if (result.status === 'unavailable') {
        if (liveScope.current !== scopeKey) return;
        // Connecting again finds out why: another phone ordered first, or the table is closed to orders.
        setTableConnectionAttempt(attempt => attempt + 1);
        return;
      }
      if (result.status === 'limited') {
        if (liveScope.current !== scopeKey) return;
        setTableOrderNotice(tr("Please wait briefly before sending another table order."));
        return;
      }
      if (result.batch.status === 'cancelled') {
        if (liveScope.current !== scopeKey) return;
        result.releaseAttempt?.();
        setTableOrderNotice(tr("A previous attempt with this selection was cancelled. Review the table order and submit again if needed."));
        return;
      }
      setSentBatch({ scope: scopeKey, session_id: result.batch.session_id, id: result.batch.id, batch_no: result.batch.batch_no });
      onAcknowledgeTableOrder(submittedItemsRemaining.current, { session_id: result.batch.session_id, id: result.batch.id });
      result.releaseAttempt?.();
      submittedItemsRemaining.current = [];
      if (liveScope.current !== scopeKey) return;
      setJustSent(true);
      setTableOrderNotice('');
      const requestScope = liveTableRead.current;
      if (!requestScope) return;
      try {
        const currentOrder = await withTableConnectionDeadline(signal => getCustomerTableOrder(restaurantCode, tableId, signal), requestScope.signal);
        if (!requestScope.signal.aborted && liveScope.current === scopeKey) setTableOrder(currentOrder);
      }
      catch { /* An interrupted details read doesn't change the acknowledged batch. */ }
    } catch (error) {
      if (error instanceof OrderUnconfirmedError) setUnconfirmedOrder(orderAttempt);
      if (mountedScope.current === originalScope && liveScope.current === scopeKey) setTableOrderNotice(error instanceof Error ? error.message : tr("Could not send this order. Try again."));
    } finally {
      submittedItemsRemaining.current = [];
      inFlightTable.current = null;
      setTableOrderBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      className="m-auto mb-0 sm:mb-auto w-full max-w-md max-h-[calc(100dvh-1rem)] overflow-clip border-0 bg-transparent p-0 backdrop:bg-night-base/60 backdrop:backdrop-blur-xs"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return;
        const r = event.currentTarget.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) onClose();
      }}
    >
      <div
        className="selection-drawer-shell w-full sm:max-w-md bg-paper-base dark:bg-night-panel border-t sm:border border-paper-border dark:border-night-border rounded-t-3xl sm:rounded-3xl max-h-[calc(100dvh-1rem)] flex flex-col shadow-2xl text-ink dark:text-cream overflow-hidden transition-all animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="shrink-0 p-4 sm:p-5 border-b border-paper-border dark:border-night-border flex items-center justify-between bg-paper-card dark:bg-[#151A16]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-olive-deep dark:bg-brass text-paper-base dark:text-night-base flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 id="cart-drawer-title" className="text-base font-extrabold font-heading">
                {tr("Order Selection")}
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-ink-muted dark:text-cream-muted">
                  {tr(totalCount === 1 ? '{count} item selected' : '{count} items selected', { count: totalCount })}
                </span>
                {showTable && tableId && (
                  <span className="text-[10px] font-bold px-1.5 py-0.2 bg-paper-subtle dark:bg-night-subtle text-olive-deep dark:text-brass-light border border-brass/30 rounded">
                    {tr("Table {table}", { table: tableId })}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            ref={closeRef}
            data-cart-close
            onClick={onClose}
            className="min-w-11 min-h-11 p-2 rounded-xl text-ink-muted hover:text-ink dark:text-cream-muted dark:hover:text-cream hover:bg-paper-subtle dark:hover:bg-night-subtle cursor-pointer transition-colors"
            aria-label={tr("Close cart preview")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clear Local-Only Notice Pill */}
        <div className="bg-paper-subtle dark:bg-night-subtle border-b border-paper-border dark:border-night-border px-4 py-2.5 flex items-center gap-2 text-xs text-olive-deep dark:text-brass-light">
          <AlertCircle className="w-4 h-4 text-brass shrink-0" />
          <p role={orderUnconfirmed || priceChanges ? 'alert' : undefined} className={`text-sm leading-relaxed ${orderUnconfirmed || priceChanges ? 'font-semibold' : ''}`}>
            {orderUnconfirmed ? tr(orderUnconfirmedMessage)
              : priceChanges ? tr("A price changed, so your order was not sent. Check the new price below.")
              : (runningOrder?.batches.length || (showTable && sentNotice)) ? tr("You already have a table order. Send your selection to add another batch.")
              : showTable ? tr("Nothing from this selection has been sent. Send it when you are ready to order for this table.")
              : orderingPhase === 'loading' ? tr("Checking order options…")
              : orderingPhase === 'error' ? tr("Could not load order options. Your selection is still here.")
              : channel === 'whatsapp' ? tr("Your selection is saved on this device. Review your draft before opening WhatsApp.")
              : tr("Nothing has been sent. Show this selection to staff. It is saved only on this device.")}
          </p>
        </div>

        {/* Item List / Empty state */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
          {priceChanges && <ul aria-label={tr("Changed prices")} className="space-y-2 rounded-2xl border-2 border-brass bg-paper-card p-3 dark:bg-[#151A16]">
            {priceChanges.map(change => <li key={change.index} className="flex flex-wrap items-center justify-between gap-x-3 text-sm font-bold">
              <span className="min-w-0 break-words">{change.name}</span>
              <span><span className="sr-only">{tr("Old price")} </span><s className="font-normal text-ink-muted dark:text-cream-muted">{formatPrice(change.previous)}</s>
                <span aria-hidden="true"> → </span><span className="sr-only"> {tr("New price")} </span>{formatPrice(change.current)}</span>
            </li>)}
          </ul>}
          {showCartNotes && (checkoutNotice || (cartNotice && cartNotice !== reviewNotice)) && <p role="status" className="text-sm">{tr(checkoutNotice || cartNotice || '')}</p>}
          {(reviewing || pricesUnverified || showCartNotes) && (reviewing || reviewNotice) && <p id="cart-price-review" role="status" className="text-sm">{reviewing ? tr("Checking current prices…") : tr(reviewNotice ?? '')}</p>}
          {pricesUnverified && !reviewing && restaurantCode && onRefreshOrder && items.length > 0 && (
            <button type="button" onClick={() => void onRefreshOrder(restaurantCode)}
              className="min-h-11 rounded-xl border border-current/25 px-3 text-sm font-semibold">{tr("Retry price check")}</button>
          )}
          {restaurantCode && orderingPhase === 'error' && <button type="button" onClick={() => setOrderingAttempt(attempt => attempt + 1)}
            className="min-h-11 rounded-xl border border-current/25 px-3 text-sm font-semibold">{tr("Retry order options")}</button>}
          {items.length > 0 && modes.length > 0 && <CheckoutMethodPicker modes={modes} mode={mode} table={hasTableQr ? tableId : null} disabled={tableOrderBusy}
            onChange={choice => { if (!inFlightTable.current) { setCheckoutNotice(''); setModeChoice({ scope: scopeKey, mode: choice }); } }} />}
          {showTable && <section aria-label={tr("Table running order")} className="space-y-2 rounded-2xl border border-brass/45 bg-paper-card p-3 dark:bg-[#151A16]">
            <div className="flex items-start justify-between gap-3"><div><h3 className="font-heading text-sm font-extrabold">{tr("Table {table} · Running order", { table: tableId ?? '' })}</h3>
              <p className="text-xs text-ink-muted dark:text-cream-muted">{tr("Estimated summary only. Your restaurant’s POS provides the final bill.")}</p></div>
              {runningOrder && <span className="shrink-0 text-sm font-extrabold text-brass-deep dark:text-brass">{formatPrice(runningOrder.estimated_total)}</span>}
            </div>
            {sentNotice && <p role="status" className="text-xs">{sentNotice}</p>}
            {/* An unknown order result is shown at the top, where background refreshes cannot replace it. */}
            {!orderUnconfirmed && tableOrderScope === scopeKey && tableOrderNotice && <p role="status" className="text-xs">{tr(tableOrderNotice)}</p>}
            {tableOrderScope === scopeKey && canRetryTableConnection && <button type="button" className="min-h-11 rounded-lg border border-current/25 px-3 text-sm font-semibold" onClick={() => setTableConnectionAttempt(attempt => attempt + 1)}>{tr("Retry table connection")}</button>}
            {!runningOrder?.batches.length && !sentNotice && tableReady && <p className="text-xs text-ink-muted dark:text-cream-muted">{tr("No submitted items yet. Add dishes below and send your first batch.")}</p>}
            {runningOrder?.batches.map(batch => <article key={batch.id} className="rounded-xl border border-current/15 p-3">
              <div className="flex items-center justify-between gap-2"><p className="text-xs font-bold">{tr('Batch {count}', { count: batch.batch_no })} · {tr(tableOrderStatus(batch.status))}</p><span className="text-xs font-bold">{formatPrice(batch.estimated_total)}</span></div>
              <OrderProgress status={batch.status} />
              <ul className="mt-1 space-y-1">{batch.lines.map(line => <li key={line.id} className="text-xs">{line.quantity} × {line.name}</li>)}</ul>
              {batch.status === 'cancelled' && batch.cancellation_reason && <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">{batch.cancellation_reason}</p>}
            </article>)}
          </section>}
          {items.length === 0 && showTable && justSent && sentBatch?.scope === scopeKey && sentStatus === 'submitted' ? (
            <div className="animate-scale-up space-y-2 px-4 py-8 text-center">
              <div className="halo mx-auto grid size-16 place-items-center rounded-full bg-brass text-night-base">
                <Check aria-hidden="true" className="animate-pop size-8" strokeWidth={3} />
              </div>
              <p className="pt-2 font-heading text-lg font-extrabold">{tr("Your order is in!")}</p>
              <p className="text-sm text-ink-muted dark:text-cream-muted">{tr("Sit back and relax. The restaurant will confirm it soon.")}</p>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-3">
              <div className="w-12 h-12 rounded-full bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border flex items-center justify-center mx-auto text-ink-muted dark:text-cream-muted">
                <Utensils className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold font-heading">{tr("Your selection is empty")}</p>
              <p className="text-xs text-ink-muted dark:text-cream-muted max-w-xs mx-auto">
                {tr("Explore the menu and tap + on dishes you would like to order.")}
              </p>
            </div>
          ) : (
            items.map((item) => {
              const lineTotal = item.quantity * item.price;
              return (
                <div
                  key={item.lineKey ?? String(item.id)}
                  className="bg-paper-card dark:bg-[#151A16] border border-paper-border dark:border-night-border rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs"
                >
                  {/* Photo or icon */}
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border shrink-0 flex items-center justify-center">
                    <SelectionPhoto path={item.poster_path} name={item.name} />
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold break-words [overflow-wrap:anywhere] font-heading">{item.name}</h4>
                    <p className="text-xs font-semibold text-brass-deep dark:text-brass mt-0.5">
                      <DisplayOfferPrice price={item.price} offer={item.offer} /> {tr("each")}
                    </p>
                    {item.offer?.contents && <BundleContents contents={item.offer.contents} />}
                  </div>

                  {/* Quantity Stepper & Line Total */}
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-xs font-extrabold text-ink dark:text-cream font-heading">
                      {formatPrice(lineTotal)}
                    </span>
                    <div className="flex items-center gap-1 bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => { restoreCloseFocus.current = item.quantity === 1; onUpdateQuantity(item.lineKey ?? item.id, item.quantity - 1); }}
                        className="w-11 h-11 rounded flex items-center justify-center text-olive-deep dark:text-brass-light hover:bg-[#EAE5DC] dark:hover:bg-night-border cursor-pointer"
                        aria-label={tr('Decrease {dish} quantity', { dish: item.name })}
                      >
                        {item.quantity === 1 ? <Trash2 className="w-3 h-3 text-rose-500" /> : <Minus className="w-3 h-3" />}
                      </button>
                      <span className="w-5 text-center text-xs font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(item.lineKey ?? item.id, item.quantity + 1)}
                        className="w-11 h-11 rounded flex items-center justify-center text-olive-deep dark:text-brass-light hover:bg-[#EAE5DC] dark:hover:bg-night-border cursor-pointer"
                        aria-label={tr('Increase {dish} quantity', { dish: item.name })}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {channel === 'whatsapp' && mode && ordering && restaurant && items.length > 0 && onRefreshOrder && (
            <WhatsAppCheckout key={scopeKey + mode} ordering={ordering} restaurant={restaurant} mode={mode} items={items} onReview={reviewOrder} pricesUnverified={pricesUnverified} />
          )}
          {recommendations}
        </div>

        {/* Drawer Footer / Summary */}
        {items.length > 0 && (
          <div className="shrink-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-paper-border dark:border-night-border bg-paper-card dark:bg-[#151A16] space-y-3">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-ink-muted dark:text-cream-muted">{pricesUnverified ? tr("Unverified total") : tr("Estimated total")}  ({tr(totalCount === 1 ? '{count} item selected' : '{count} items selected', { count: totalCount })})</span>
              <span className="text-base sm:text-lg font-extrabold text-brass-deep dark:text-brass font-heading">
                {formatPrice(totalAmount)}
              </span>
            </div>

            <p id="dine-in-order-limit" role="status" className={orderLimitNotice ? 'text-xs text-rose-800 dark:text-rose-200' : 'sr-only'}>{orderLimitNotice}</p>
            <div className="grid grid-cols-2 gap-2">
              {showTable && <button type="button" disabled={!tableReady || tableOrderBusy || reviewing || pricesUnverified || Boolean(orderLimitNotice)}
                aria-describedby={pricesUnverified && reviewNotice ? 'cart-price-review' : orderLimitNotice ? 'dine-in-order-limit' : undefined}
                onClick={() => void sendTableOrder()}
                className="col-span-2 min-h-12 rounded-xl bg-olive-deep px-3 text-sm font-extrabold text-white disabled:opacity-50 dark:bg-brass dark:text-night-base">
                {sending ? tr("Sending to restaurant…") : orderUnconfirmed ? tr("Check my order") : priceChanges ? tr("Send at the new price") : tr("Send dine-in order")}
              </button>}
              <button
                type="button"
                onClick={() => { restoreCloseFocus.current = true; onClearCart(); }}
                className="min-h-[44px] px-3 rounded-xl border border-paper-border dark:border-night-border text-xs font-semibold text-ink-muted dark:text-cream-muted hover:bg-paper-subtle dark:hover:bg-night-subtle cursor-pointer transition-colors"
              >
                Clear Selection
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-3 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs rounded-xl cursor-pointer transition-all shadow-xs"
              >
                Back to Menu
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
};

function tableOrderStatus(status: string) {
  return ({ submitted: 'Waiting for restaurant', confirmed: 'Confirmed', served: 'Served', cancelled: 'Cancelled' } as Record<string, string>)[status] ?? status;
}
