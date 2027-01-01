import { useMenuCopy } from '../../lib/menuCopy';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Bell } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { withTableConnectionDeadline } from '../../lib/tableConnectionDeadline';
import { actions, button, isServiceActionDisabled, parsePendingServiceTokens, parseServiceTokens, serializeServiceTokens, statuses, type ServiceKind, type Receipt } from './service';

import { bottledWaterItem, noTableWater, readTableWater, type TableWater } from '../../lib/tableWater';
import type { MenuItem } from '../../types/menu';

const checkingSend = 'Connection interrupted. Checking whether your request reached staff…';
const retrySend = 'Could not confirm your request yet. You can retry the same request.';

function isReceipt(value: unknown): value is Receipt {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row.kind === 'string' && Object.prototype.hasOwnProperty.call(actions, row.kind) &&
    typeof row.status === 'string' && Object.prototype.hasOwnProperty.call(statuses, row.status);
}

const requestSent = 'Request sent. You can ask for another kind of help while it is being handled.';
const tableShortcut = 'inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81]';
export function completedServiceCounts(receipts: readonly Receipt[]) {
  const counts = new Map<ServiceKind, number>();
  for (const row of receipts) if (row.status === 'completed') counts.set(row.kind, (counts.get(row.kind) ?? 0) + 1);
  return [...counts];
}
const requestName = (kind: ServiceKind) => kind === 'water' ? 'Complimentary water' : actions[kind];

const wideTableToolsQuery = '(min-width: 80rem) and (hover: hover) and (pointer: fine)';
const isWideTableTools = () => typeof window.matchMedia === 'function' && window.matchMedia(wideTableToolsQuery).matches;
function subscribeTableTools(callback: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {};
  const viewport = window.matchMedia(wideTableToolsQuery);
  viewport.addEventListener('change', callback);
  return () => viewport.removeEventListener('change', callback);
}

export default function CustomerService({ code, table, orderStatus, menuItems = [], onOpenPaidWater, toolbarHost }: {
  code: string; table: string; orderStatus?: ReactNode | ((renderToolbar: (orderButton: ReactNode) => ReactNode) => ReactNode);
  menuItems?: MenuItem[]; onOpenPaidWater?: (id: MenuItem['id']) => void;
  toolbarHost?: HTMLElement | null;
}) {
  const tr = useMenuCopy();
  const key = JSON.stringify(['zaqoota.service', code, table]);
  const pendingKey = `${key}:pending`;
  const requestsId = useId();
  const requestsPanel = useRef<HTMLDivElement>(null);
  const wideTableTools = useSyncExternalStore(subscribeTableTools, isWideTableTools, () => false);
  const docked = Boolean(toolbarHost) && !wideTableTools;
  const [initialPending] = useState(() => {
    try { return parsePendingServiceTokens(sessionStorage.getItem(pendingKey)); } catch { return {}; }
  });
  const retryTokens = useRef<Partial<Record<ServiceKind, string>>>({ ...initialPending });
  const [tokens, setTokens] = useState(() => {
    try { return [...new Set([...parseServiceTokens(sessionStorage.getItem(key)), ...Object.values(initialPending)])].slice(-6); }
    catch { return []; }
  });
  const tokensRef = useRef(tokens);
  tokensRef.current = tokens;
  const [receipts, setReceipts] = useState<Record<string, Receipt>>({});
  const receiptsRef = useRef(receipts);
  receiptsRef.current = receipts;
  const [available, setAvailable] = useState(false);
  const [water, setWater] = useState<TableWater>(noTableWater);
  const [waterIssue, setWaterIssue] = useState(false);
  const [waterAttempt, setWaterAttempt] = useState(0);
  const paidWater = bottledWaterItem(water, menuItems);
  const canRequestWater = available && water.complimentary;
  const [availabilityIssue, setAvailabilityIssue] = useState(false);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const retryAvailability = useRef<(() => Promise<void>) | null>(null);
  const [statusIssue, setStatusIssue] = useState(false);
  const [open, setOpen] = useState(false);
  const submitScope = useRef<AbortController | null>(null);
  const busyKindsRef = useRef<Set<ServiceKind>>(new Set());
  const [busyKinds, setBusyKinds] = useState<Set<ServiceKind>>(() => new Set());
  const [message, setMessage] = useState(() => Object.keys(initialPending).length ? checkingSend : '');
  const tokenSignature = tokens.join('|');

  const storePending = useCallback(() => {
    try {
      if (Object.keys(retryTokens.current).length) sessionStorage.setItem(pendingKey, JSON.stringify(retryTokens.current));
      else sessionStorage.removeItem(pendingKey);
    } catch { /* The open tab still remembers pending attempts without storage. */ }
  }, [pendingKey]);

  useEffect(() => {
    const scope = new AbortController();
    submitScope.current = scope;
    return () => {
      submitScope.current = null;
      scope.abort();
    };
  }, [key]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    let loading = false;
    let controller: AbortController | undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;
    const checkAvailability = async () => {
      if (!active || loading) return;
      loading = true;
      setCheckingAvailability(true);
      const request = new AbortController();
      controller = request;
      deadline = setTimeout(() => request.abort(), 10000);
      try {
        const { data, error } = await client.rpc('service_available', { p_code: code, p_table: table }).abortSignal(request.signal);
        if (!active) return;
        if (error || typeof data !== 'boolean') setAvailabilityIssue(true);
        else {
          setAvailable(data);
          setAvailabilityIssue(false);
        }
      } catch {
        if (active) setAvailabilityIssue(true);
      } finally {
        loading = false;
        clearTimeout(deadline);
        if (active) setCheckingAvailability(false);
      }
    };
    retryAvailability.current = checkAvailability;
    void checkAvailability();
    window.addEventListener('online', checkAvailability);
    return () => {
      active = false;
      retryAvailability.current = null;
      clearTimeout(deadline);
      controller?.abort();
      window.removeEventListener('online', checkAvailability);
    };
  }, [code, table]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    let loading = false;
    let controller: AbortController | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const refreshWater = async () => {
      if (!active || loading) return;
      loading = true;
      const request = new AbortController();
      controller = request;
      timeout = setTimeout(() => request.abort(), 10000);
      try {
        const { data, error } = await client.rpc('get_table_water_options', { p_code: code, p_table: table }).abortSignal(request.signal);
        if (error) throw error;
        if (active) { setWater(readTableWater(data)); setWaterIssue(false); }
      } catch { if (active) { setWater(noTableWater); setWaterIssue(true); } }
      finally { loading = false; clearTimeout(timeout); }
    };
    void refreshWater();
    window.addEventListener('online', refreshWater);
    return () => { active = false; clearTimeout(timeout); controller?.abort(); window.removeEventListener('online', refreshWater); };
  }, [code, table, waterAttempt]);

  useEffect(() => {
    const client = supabase;
    if (!client || !tokenSignature) return;
    const scope = new AbortController();
    let loading = false;
    const refresh = async () => {
      if (scope.signal.aborted || loading || document.hidden) return;
      loading = true;
      try {
        const activeTokens = tokensRef.current.filter(token => !['completed', 'expired'].includes(receiptsRef.current[token]?.status ?? ''));
        const results = await Promise.all(activeTokens.map(async token => {
          try {
            const { data, error } = await withTableConnectionDeadline(
              async signal => await client.rpc('service_status', { p_token: token }).abortSignal(signal),
              scope.signal,
            );
            return { token, receipt: !error && isReceipt(data) ? data : null, failed: Boolean(error) || (data != null && !isReceipt(data)) };
          } catch {
            return { token, receipt: null, failed: true };
          }
        }));
        if (scope.signal.aborted) return;
        setStatusIssue(results.some(row => row.failed));
        const updates = results.flatMap(row => row.receipt ? [[row.token, row.receipt] as const] : []);
        let confirmedRetry = false;
        for (const [token, receipt] of updates) {
          if (retryTokens.current[receipt.kind] === token) {
            delete retryTokens.current[receipt.kind];
            confirmedRetry = true;
          }
        }
        if (confirmedRetry) storePending();
        if (updates.length) {
          setReceipts(previous => {
            const next = { ...previous, ...Object.fromEntries(updates) };
            receiptsRef.current = next;
            return next;
          });
        }
        const hasUnconfirmedRetry = results.some(row => !row.receipt && Object.values(retryTokens.current).includes(row.token));
        if (confirmedRetry || hasUnconfirmedRetry) setMessage(current => current === checkingSend || current === retrySend
          ? (hasUnconfirmedRetry ? retrySend : 'Request received. Check its status above.') : current);
      } finally {
        loading = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      scope.abort();
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [code, tokenSignature, storePending]);

  function rememberToken(token: string) {
    const next = [...new Set([...tokensRef.current, token])].slice(-6);
    tokensRef.current = next;
    setTokens(next);
    try { sessionStorage.setItem(key, serializeServiceTokens(next)); } catch { /* Keep tokens in memory. */ }
  }

  async function submit(kind: ServiceKind) {
    const client = supabase;
    const scope = submitScope.current;
    if (!client || !scope || scope.signal.aborted || busyKindsRef.current.has(kind) || (kind === 'water' && !canRequestWater)) return;
    if (openRequests.some(row => row.receipt?.kind === kind)) {
      setMessage('Staff already have this request for your table. You can choose another type of help.');
      return;
    }
    const starting = new Set(busyKindsRef.current).add(kind);
    busyKindsRef.current = starting;
    setBusyKinds(starting);
    setMessage('');
    let requestToken: string | undefined;
    try {
      requestToken = retryTokens.current[kind] ?? crypto.randomUUID();
      retryTokens.current[kind] = requestToken;
      storePending();
      const { data, error } = await withTableConnectionDeadline(
        async signal => await client.rpc('service_submit', {
          p_code: code, p_table: table, p_kind: kind, p_token: requestToken,
        }).abortSignal(signal),
        scope.signal,
      );
      if (scope.signal.aborted) return;
      if (error || !data || !['sent', 'unavailable', 'duplicate', 'limited'].includes(data.status) ||
          (data.status === 'sent' && (!isReceipt(data.receipt) || data.receipt.kind !== kind))) {
        rememberToken(requestToken);
        setMessage(checkingSend);
      } else if (data.status === 'sent') {
        delete retryTokens.current[kind];
        storePending();
        rememberToken(requestToken);
        setReceipts(previous => {
          const next = { ...previous, [requestToken!]: data.receipt as Receipt };
          receiptsRef.current = next;
          return next;
        });
        setMessage(requestSent);
      } else {
        delete retryTokens.current[kind];
        storePending();
        if (data.status === 'unavailable') {
          if (kind === 'water') setWater(previous => ({ ...previous, complimentary: false }));
          else setAvailable(false);
        }
        setMessage(data.status === 'duplicate' ? 'Staff already have this request for your table.'
          : data.status === 'limited' ? 'Please wait before sending another request.'
          : kind === 'water' ? 'Complimentary water is no longer available for this table.' : 'Service requests are unavailable for this table.');
      }
    } catch {
      if (scope.signal.aborted) return;
      if (requestToken) {
        rememberToken(requestToken);
        setMessage(checkingSend);
      } else setMessage('Service requests could not start on this device.');
    } finally {
      if (!scope.signal.aborted) {
        const remaining = new Set(busyKindsRef.current);
        remaining.delete(kind);
        busyKindsRef.current = remaining;
        setBusyKinds(remaining);
      }
    }
  }

  const openRequests = tokens.map(token => ({ token, receipt: receipts[token] }))
    .filter((row): row is { token: string; receipt: Receipt } => Boolean(row.receipt) &&
      (row.receipt!.status === 'pending' || row.receipt!.status === 'accepted'));
  const history = tokens.map(token => ({ token, receipt: receipts[token] })).filter(row => Boolean(row.receipt));
  const expired = history.filter(({ receipt }) => receipt?.status === 'expired').length;
  const finished = completedServiceCounts(history.flatMap(({ receipt }) => receipt ? [receipt] : []));
  if (!orderStatus && !available && !paidWater && !waterIssue && history.length === 0 && !message && !availabilityIssue && !statusIssue) return null;

  const renderToolbar = (orderButton?: ReactNode) => {
    if (!orderButton && !available) return null;
    const toolbar = <div className="fl-table-actions grid max-w-lg grid-cols-2 gap-2">
    {orderButton}
    {available && <button type="button" className={tableShortcut + ' fl-primary border-transparent bg-olive-deep text-white hover:bg-[#354724] dark:bg-brass dark:text-night-base dark:hover:bg-[#E2BC73]'}
      aria-label={tr(open ? "Hide requests" : "Request service")} aria-expanded={open} aria-controls={requestsId}
      title={tr("Request service")}
      onClick={event => {
        const keyboard = event.detail === 0;
        setOpen(!open);
        if (docked && !open) window.requestAnimationFrame(() => {
          const panel = requestsPanel.current;
          if (!panel || panel.hidden) return;
          if (keyboard) panel.focus({ preventScroll: true });
          const visibleTop = document.getElementById('menu-category-nav')?.getBoundingClientRect().bottom ?? 0;
          const top = panel.getBoundingClientRect().top;
          if (top < visibleTop || top > window.innerHeight - 72) panel.scrollIntoView({ block: 'start' });
        });
      }}>
      <Bell aria-hidden="true" className="size-4 shrink-0" />
      <span data-table-action-label className="grid text-xs sm:text-sm">
        <span aria-hidden="true" className="invisible col-start-1 row-start-1">{tr("Request service")}</span>
        <span className="col-start-1 row-start-1">{open ? tr("Hide requests") : tr("Request service")}</span>
      </span>
    </button>}

  </div>;
    return docked && toolbarHost ? createPortal(toolbar, toolbarHost) : toolbar;
  };

  return (
    <section aria-label={tr("Table tools")} className={`fl-table-tools ${docked ? 'fl-table-tools--docked' : ''} space-y-3 rounded-2xl border border-brass/45 bg-white p-3 shadow-2xs dark:bg-night-panel`}>
      <div className="fl-table-tools-meta flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="text-xs font-extrabold uppercase tracking-widest text-[#735524] dark:text-brass">{tr('Table {table}', {table})}</p>
        {openRequests.length > 0 && <p className="text-xs text-ink-muted dark:text-cream-muted">{tr(openRequests.length === 1 ? '{count} request in progress' : '{count} requests in progress', {count: openRequests.length})}</p>}
      </div>
      {typeof orderStatus === 'function' ? orderStatus(renderToolbar) : renderToolbar(orderStatus)}
      {openRequests.length > 0 && <ul aria-label={tr("Active service requests")} className="flex flex-wrap gap-2">
        {openRequests.map(({ token, receipt }) => <li key={token} className="inline-flex max-w-full flex-wrap items-center gap-x-2 rounded-lg border border-current/15 bg-[#FAF8F3] px-2.5 py-1.5 text-xs dark:bg-night-subtle">
          <span className="font-semibold">{tr(requestName(receipt.kind))}</span><span className="text-ink-muted dark:text-[#EBCB81]">{tr(statuses[receipt.status])}</span>
        </li>)}
      </ul>}
      {(finished.length > 0 || expired > 0) && <details className="border-t border-current/10 pt-1 text-xs">
        <summary className="min-h-11 cursor-pointer rounded-lg py-3 font-semibold focus-visible:outline-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81]">
          {finished.length ? tr('Completed requests ({count})', {count: finished.reduce((sum, [, count]) => sum + count, 0)}) : tr("Request history")}
          {expired > 0 && <span className="ml-2 font-normal text-ink-muted dark:text-cream-muted">{tr('{count} expired', {count: expired})}</span>}
        </summary>
        <ul className="space-y-1 pb-2">
          {finished.map(([kind, count]) => <li key={kind}>{tr(requestName(kind))} <span className="font-semibold">× {count}</span></li>)}
          {expired > 0 && <li>{tr("Expired requests can be sent again from Request service.")}</li>}
        </ul>
      </details>}
      <div id={requestsId} ref={requestsPanel} tabIndex={-1} className="fl-request-panel" hidden={!available || !open}>
        {available && open && <div className="fl-service-actions grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(actions).map(([kind, label]) => {
          const serviceKind = kind as ServiceKind;
          if (serviceKind === 'water' && !canRequestWater) return null;
          const actionLabel = serviceKind === 'water' ? 'Request complimentary water' : label;
          const alreadyOpen = openRequests.some(row => row.receipt.kind === serviceKind);
          return <button key={kind} className={button + ' w-full'} type="button" disabled={isServiceActionDisabled(serviceKind, busyKinds, alreadyOpen)}
            onClick={() => void submit(serviceKind)}>{busyKinds.has(serviceKind) ? tr("Sending…") : alreadyOpen ? serviceKind === 'water' ? tr("Complimentary water requested") : tr('{request} requested', {request: tr(label)}) : tr(actionLabel)}</button>;
        })}
        </div>}
      </div>
      {available && open && canRequestWater && <p className="text-xs">{tr("Complimentary water is a staff request, not a purchase.")}</p>}
      {paidWater && onOpenPaidWater && <div data-table-tool-detail className="flex flex-wrap items-center gap-2 rounded-xl border border-current/20 p-3">
        <button type="button" className={button} onClick={() => onOpenPaidWater(paidWater.id)}>{tr("View bottled water (paid)")}</button>
        <p className="text-xs">{tr("Choose size and quantity from the menu and review your cart before ordering.")}</p>
      </div>}
      {waterIssue && <p role="status" className="text-xs">{tr("Water options could not refresh. Other table tools still work.")}{' '}
        <button type="button" className={button} onClick={() => setWaterAttempt(attempt => attempt + 1)}>{tr("Retry water options")}</button></p>}
      {availabilityIssue && <div data-table-tool-detail className="flex flex-wrap items-center gap-2">
        <p role="status" className="text-xs text-ink-muted dark:text-cream-muted">{tr("Table service could not refresh.")}</p>
        <button type="button" className={button} aria-disabled={checkingAvailability}
          onClick={() => void retryAvailability.current?.()}>{checkingAvailability ? tr("Checking table service…") : tr("Retry table service")}</button>
      </div>}
      {statusIssue && !availabilityIssue && <p role="status" className="text-xs text-ink-muted dark:text-cream-muted">
        {tr("{tr('Some service statuses could not refresh. The last known statuses are shown.')}")}
      </p>}
      {message && (message !== requestSent || openRequests.length > 0) && <p role="status" className="text-xs text-ink-muted dark:text-cream-muted">{tr(message)}</p>}
    </section>
  );
}
