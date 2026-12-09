import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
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

export default function CustomerService({ code, table, orderStatus, menuItems = [], onOpenPaidWater }: {
  code: string; table: string; orderStatus?: ReactNode;
  menuItems?: MenuItem[]; onOpenPaidWater?: (id: MenuItem['id']) => void;
}) {
  const key = JSON.stringify(['zaqoota.service', code, table]);
  const pendingKey = `${key}:pending`;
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
        setMessage('Request sent. You can ask for another kind of help while it is being handled.');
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
  if (!available && !paidWater && !waterIssue && history.length === 0 && !message && !availabilityIssue && !statusIssue) return orderStatus ?? null;
  return (
    <section aria-label="Table tools" className="space-y-2 rounded-2xl border border-[#C5A059]/45 bg-[#FFFFFF] p-3 shadow-2xs dark:bg-[#1A201B]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-widest text-[#9E7B35] dark:text-[#C5A059]">Table {table}</p>
          {openRequests.length > 0 && <p className="text-xs text-[#636D64] dark:text-[#9BA69C]">{openRequests.length} request{openRequests.length === 1 ? '' : 's'} in progress</p>}</div>
        {available && <button type="button" className={button + ' bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close requests' : openRequests.length ? 'Request more help' : 'Request service'}
        </button>}
        {orderStatus}
      </div>
      {history.length > 0 && <ul aria-label="Your service request status" className="flex flex-wrap gap-2">
        {history.slice(-6).map(({ token, receipt }) => <li key={token} className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#E6E2D8] bg-[#F3EFEA] px-3 py-1.5 text-xs dark:border-[#2F3B32] dark:bg-[#242D26]">
          <span className="truncate font-semibold">{receipt!.kind === 'water' ? 'Complimentary water' : actions[receipt!.kind]}</span><span className="shrink-0 text-[#636D64] dark:text-[#C5A059]">{statuses[receipt!.status]}</span>
        </li>)}
      </ul>}
      {available && open && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(actions).map(([kind, label]) => {
          const serviceKind = kind as ServiceKind;
          if (serviceKind === 'water' && !canRequestWater) return null;
          const actionLabel = serviceKind === 'water' ? 'Request complimentary water' : label;
          const alreadyOpen = openRequests.some(row => row.receipt.kind === serviceKind);
          return <button key={kind} className={button + ' w-full'} type="button" disabled={isServiceActionDisabled(serviceKind, busyKinds, alreadyOpen)}
            onClick={() => void submit(serviceKind)}>{busyKinds.has(serviceKind) ? 'Sending…' : alreadyOpen ? serviceKind === 'water' ? 'Complimentary water requested' : `${label} requested` : actionLabel}</button>;
        })}
      </div>}
      {available && open && canRequestWater && <p className="text-xs">Complimentary water is a staff request, not a purchase.</p>}
      {paidWater && onOpenPaidWater && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-current/20 p-3">
        <button type="button" className={button} onClick={() => onOpenPaidWater(paidWater.id)}>View bottled water (paid)</button>
        <p className="text-xs">Choose size and quantity from the menu and review your cart before ordering.</p>
      </div>}
      {waterIssue && <p role="status" className="text-xs">Water options could not refresh. Other table tools still work.{' '}
        <button type="button" className={button} onClick={() => setWaterAttempt(attempt => attempt + 1)}>Retry water options</button></p>}
      {availabilityIssue && <div className="flex flex-wrap items-center gap-2">
        <p role="status" className="text-xs text-[#636D64] dark:text-[#9BA69C]">Table service could not refresh.</p>
        <button type="button" className={button} aria-disabled={checkingAvailability}
          onClick={() => void retryAvailability.current?.()}>{checkingAvailability ? 'Checking table service…' : 'Retry table service'}</button>
      </div>}
      {statusIssue && !availabilityIssue && <p role="status" className="text-xs text-[#636D64] dark:text-[#9BA69C]">
        Some service statuses could not refresh. The last known statuses are shown.
      </p>}
      {message && <p role="status" className="text-xs text-[#636D64] dark:text-[#9BA69C]">{message}</p>}
    </section>
  );
}
