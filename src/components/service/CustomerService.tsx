import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { actions, button, isServiceActionDisabled, parseServiceTokens, serializeServiceTokens, statuses, type ServiceKind, type Receipt } from './service';

export default function CustomerService({ code, table }: { code: string; table: string }) {
  const key = JSON.stringify(['zaqoota.service', code, table]);
  const [tokens, setTokens] = useState(() => {
    try { return parseServiceTokens(sessionStorage.getItem(key)); } catch { return []; }
  });
  const tokensRef = useRef(tokens);
  tokensRef.current = tokens;
  const [receipts, setReceipts] = useState<Record<string, Receipt>>({});
  const receiptsRef = useRef(receipts);
  receiptsRef.current = receipts;
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const busyKindsRef = useRef<Set<ServiceKind>>(new Set());
  const [busyKinds, setBusyKinds] = useState<Set<ServiceKind>>(() => new Set());
  const [message, setMessage] = useState('');
  const tokenSignature = tokens.join('|');

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    void client.rpc('service_available', { p_code: code, p_table: table }).then(({ data }) => {
      if (active) setAvailable(data === true);
    });
    return () => { active = false; };
  }, [code, table]);

  useEffect(() => {
    const client = supabase;
    if (!client || !tokenSignature) return;
    let active = true;
    let loading = false;
    const refresh = async () => {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const activeTokens = tokensRef.current.filter(token => !['completed', 'expired'].includes(receiptsRef.current[token]?.status ?? ''));
        const results = await Promise.all(activeTokens.map(async token => {
          const { data, error } = await client.rpc('service_status', { p_token: token });
          return !error && data ? [token, data as Receipt] as const : null;
        }));
        if (!active) return;
        const updates = results.filter((row): row is readonly [string, Receipt] => row !== null);
        if (updates.length) {
          setReceipts(previous => {
            const next = { ...previous, ...Object.fromEntries(updates) };
            receiptsRef.current = next;
            return next;
          });
          setMessage('');
        }
      } finally {
        loading = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [code, tokenSignature]);

  function rememberToken(token: string) {
    const next = [...new Set([...tokensRef.current, token])].slice(-6);
    tokensRef.current = next;
    setTokens(next);
    try { sessionStorage.setItem(key, serializeServiceTokens(next)); } catch { /* Keep tokens in memory. */ }
  }

  async function submit(kind: ServiceKind) {
    if (!supabase || busyKindsRef.current.has(kind)) return;
    if (openRequests.some(row => row.receipt?.kind === kind)) {
      setMessage('Staff already have this request for your table. You can choose another type of help.');
      return;
    }
    const starting = new Set(busyKindsRef.current).add(kind);
    busyKindsRef.current = starting;
    setBusyKinds(starting);
    setMessage('');
    const requestToken = crypto.randomUUID();
    try {
      const { data, error } = await supabase.rpc('service_submit', {
        p_code: code, p_table: table, p_kind: kind, p_token: requestToken,
      });
      if (error) {
        rememberToken(requestToken);
        setMessage('Connection interrupted. Checking whether your request reached staff…');
      } else if (data.status === 'sent') {
        rememberToken(requestToken);
        setReceipts(previous => {
          const next = { ...previous, [requestToken]: data.receipt as Receipt };
          receiptsRef.current = next;
          return next;
        });
        setMessage('Request sent. You can ask for another kind of help while it is being handled.');
      } else {
        if (data.status === 'unavailable') setAvailable(false);
        setMessage(data.status === 'duplicate' ? 'Staff already have this request for your table.'
          : data.status === 'limited' ? 'Please wait before sending another request.'
          : 'Service requests are unavailable for this table.');
      }
    } catch {
      rememberToken(requestToken);
      setMessage('Connection interrupted. Checking whether your request reached staff…');
    } finally {
      const remaining = new Set(busyKindsRef.current);
      remaining.delete(kind);
      busyKindsRef.current = remaining;
      setBusyKinds(remaining);
    }
  }

  const openRequests = tokens.map(token => ({ token, receipt: receipts[token] }))
    .filter((row): row is { token: string; receipt: Receipt } => Boolean(row.receipt) &&
      (row.receipt!.status === 'pending' || row.receipt!.status === 'accepted'));
  const history = tokens.map(token => ({ token, receipt: receipts[token] })).filter(row => Boolean(row.receipt));
  if (!available && history.length === 0 && !message) return null;
  return (
    <section aria-label="Table service" className="space-y-2 rounded-2xl border border-[#C5A059]/45 bg-[#FFFFFF] p-3 shadow-2xs dark:bg-[#1A201B]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-widest text-[#9E7B35] dark:text-[#C5A059]">Table {table} · Service</p>
          {openRequests.length > 0 && <p className="text-xs text-[#636D64] dark:text-[#9BA69C]">{openRequests.length} request{openRequests.length === 1 ? '' : 's'} in progress</p>}</div>
        {available && <button type="button" className={button + ' bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close requests' : openRequests.length ? 'Request more help' : 'Request service'}
        </button>}
      </div>
      {history.length > 0 && <ul aria-label="Your service request status" className="flex flex-wrap gap-2">
        {history.slice(-6).map(({ token, receipt }) => <li key={token} className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#E6E2D8] bg-[#F3EFEA] px-3 py-1.5 text-xs dark:border-[#2F3B32] dark:bg-[#242D26]">
          <span className="truncate font-semibold">{actions[receipt!.kind]}</span><span className="shrink-0 text-[#636D64] dark:text-[#C5A059]">{statuses[receipt!.status]}</span>
        </li>)}
      </ul>}
      {available && open && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(actions).map(([kind, label]) => {
          const serviceKind = kind as ServiceKind;
          const alreadyOpen = openRequests.some(row => row.receipt.kind === serviceKind);
          return <button key={kind} className={button + ' w-full'} type="button" disabled={isServiceActionDisabled(serviceKind, busyKinds, alreadyOpen)}
            onClick={() => void submit(serviceKind)}>{busyKinds.has(serviceKind) ? 'Sending…' : alreadyOpen ? `${label} requested` : label}</button>;
        })}
      </div>}
      {message && <p role="status" className="text-xs text-[#636D64] dark:text-[#9BA69C]">{message}</p>}
    </section>
  );
}
