import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { actions, button, statuses, type ServiceKind, type Receipt } from './service';

export default function CustomerService({ code, table }: { code: string; table: string }) {
  const key = JSON.stringify(['zaqoota.service', code, table]);
  const [token, setToken] = useState(() => {
    try { return sessionStorage.getItem(key); } catch { return null; }
  });
  const [available, setAvailable] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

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
    if (!client || !token || receipt?.status === 'completed' || receipt?.status === 'expired') return;
    let active = true;
    let loading = false;
    const refresh = async () => {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const { data, error } = await client.rpc('service_status', { p_token: token });
        if (active && !error) {
          setReceipt(data);
          if (data) setMessage('');
        }
      } finally {
        loading = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 8000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [token, receipt?.status]);

  async function submit(kind: ServiceKind) {
    if (!supabase || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const requestToken = token && !receipt ? token : crypto.randomUUID();
      const { data, error } = await supabase.rpc('service_submit', {
        p_code: code, p_table: table, p_kind: kind, p_token: requestToken,
      });
      if (error) {
        setMessage('Could not confirm your request. Try again.');
        setReceipt(null);
        setToken(requestToken);
        try { sessionStorage.setItem(key, requestToken); } catch { /* Keep the token in memory. */ }
      } else if (data.status === 'sent') {
        setReceipt(data.receipt);
        setToken(requestToken);
        try { sessionStorage.setItem(key, requestToken); } catch { /* Keep the token in memory. */ }
        setOpen(false);
      } else {
        if (data.status === 'unavailable') setAvailable(false);
        setMessage(data.status === 'duplicate' ? 'Staff already have this request for your table.'
          : data.status === 'limited' ? 'Please wait before sending another request.'
          : 'Service requests are unavailable for this table.');
      }
    } catch {
      setMessage('Could not send your request. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!available && !token && !message) return null;
  const inProgress = receipt?.status === 'pending' || receipt?.status === 'accepted';
  return (
    <section aria-label="Table service" className="rounded-2xl border border-[#C5A059]/50 p-3">
      {available && !inProgress && (
        <button type="button" className={button} aria-expanded={open} onClick={() => setOpen(!open)}>
          Request table service
        </button>
      )}
      {available && open && !inProgress && (
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries(actions).map(([kind, label]) => (
            <button key={kind} className={button} type="button" disabled={busy}
              onClick={() => void submit(kind as ServiceKind)}>{label}</button>
          ))}
        </div>
      )}
      <p role="status" className="text-sm">
        {message || (receipt ? actions[receipt.kind] + ' · ' + statuses[receipt.status] : '')}
      </p>
    </section>
  );
}
