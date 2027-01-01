import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { readOperatorArDiagnostics, type OperatorArDiagnostics } from '../../lib/operator';
import { pakistanDateTime } from '../../lib/pakistanTime';

export default function AdminArDiagnostics({ restaurant, onAccessLost }: {
  restaurant: string;
  onAccessLost: () => void;
}) {
  const [request, setRequest] = useState(0);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [data, setData] = useState<OperatorArDiagnostics | null>(null);

  useEffect(() => {
    if (!request || !supabase) return;
    let current = true;
    void readOperatorArDiagnostics(supabase, restaurant).then((result) => {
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
    setData(null);
    setStatus('loading');
    setRequest((n) => n + 1);
  }

  return (
    <section className="rounded-2xl border border-paper-border bg-white p-5 dark:border-night-border dark:bg-night-panel" aria-labelledby="admin-ar-diagnostics">
      <h3 id="admin-ar-diagnostics" className="font-bold">AR model diagnostics</h3>
      <p className="mt-2 text-sm">Check whether available dishes with AR switched on have an approved active model linked to the dish.</p>
      <button type="button" className="min-h-11 underline" onClick={check} disabled={status === 'loading'}>
        {status === 'error' ? 'Retry AR model diagnostics' : status === 'ready' ? 'Refresh AR model diagnostics' : 'Check AR model diagnostics'}
      </button>
      {status === 'loading' && <p role="status">Checking AR model links…</p>}
      {status === 'error' && <p role="alert">Diagnostics unavailable. Basic restaurant information is still available.</p>}
      {data && (
        <>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Available items with AR switched on', data.ar_switched_on],
              ['With an approved active model', data.approved_active_models],
              ['Without an approved active model', data.ar_switched_on - data.approved_active_models],
            ].map(([label, value]) => (
              <div key={label}><dt className="opacity-70">{label}</dt><dd className="font-semibold">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-3 text-xs">Checked {pakistanDateTime(data.checked_at)} PKT. A linked approval does not verify file availability, restaurant entitlement or playback on a device.</p>
        </>
      )}
    </section>
  );
}
