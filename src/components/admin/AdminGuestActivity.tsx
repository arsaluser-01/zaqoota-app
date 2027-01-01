import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { readOperatorGuestActivity, type OperatorGuestActivity } from '../../lib/operator';
import { pakistanDateTime } from '../../lib/pakistanTime';

export default function AdminGuestActivity({ restaurant, onAccessLost }: {
  restaurant: string;
  onAccessLost: () => void;
}) {
  const [request, setRequest] = useState(0);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [data, setData] = useState<OperatorGuestActivity | null>(null);

  useEffect(() => {
    if (!request || !supabase) return;
    let current = true;
    void readOperatorGuestActivity(supabase, restaurant).then((result) => {
      if (!current) return;
      setData(result);
      setStatus('ready');
    }).catch((e) => {
      if (!current) return;
      setStatus('error');
      if (['42501', 'PGRST301', 'PGRST302', 'PGRST303'].includes(e?.code))
        onAccessLost();
    });
    return () => { current = false; };
  }, [request, restaurant, onAccessLost]);

  function check() {
    if (status === 'loading') return;
    setData(null);
    if (!supabase) { setStatus('error'); return; }
    setStatus('loading');
    setRequest((n) => n + 1);
  }

  return (
    <section className="rounded-2xl border border-paper-border bg-white p-5 dark:border-night-border dark:bg-night-panel" aria-labelledby="admin-guest-activity">
      <h3 id="admin-guest-activity" className="font-bold">Recorded guest activity</h3>
      <p className="mt-2 text-sm">Check menu and AR activity recorded for this restaurant over the last seven days.</p>
      <button type="button" className="min-h-11 underline aria-disabled:cursor-wait aria-disabled:opacity-60" onClick={check} aria-disabled={status === 'loading'}>
        {status === 'error' ? 'Retry recorded guest activity' : status === 'ready' ? 'Refresh recorded guest activity' : 'Check recorded guest activity'}
      </button>
      <p role="status" aria-atomic="true" className={status === 'idle' || status === 'error' ? 'sr-only' : 'text-sm'}>
        {status === 'loading' ? 'Checking recorded activity…' : status === 'ready' ? 'Recorded guest activity updated.' : ''}
      </p>
      {status === 'error' && <p role="alert">Diagnostics unavailable. Basic restaurant information is still available.</p>}
      {data && (
        <>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Menu opens', data.menu_opens],
              ['Dish views', data.dish_views],
              ['AR starts', data.ar_starts],
              ['AR failures', data.ar_failures],
            ].map(([label, value]) => (
              <div key={label}><dt className="opacity-70">{label}</dt><dd className="font-semibold">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-3 text-xs">Checked {pakistanDateTime(data.checked_at)} PKT. Repeated events count. Zero means no events were recorded for that measure, not necessarily no activity. These counts do not measure unique guests, orders, or AR success rates.</p>
        </>
      )}
    </section>
  );
}
