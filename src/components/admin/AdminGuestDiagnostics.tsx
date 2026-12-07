import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { readOperatorGuestDiagnostics, type OperatorGuestDiagnostics } from '../../lib/operator';

export default function AdminGuestDiagnostics({ restaurant, onAccessLost }: {
  restaurant: string;
  onAccessLost: () => void;
}) {
  const [request, setRequest] = useState(0);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [data, setData] = useState<OperatorGuestDiagnostics | null>(null);

  useEffect(() => {
    if (!request || !supabase) return;
    let current = true;
    void readOperatorGuestDiagnostics(supabase, restaurant).then((result) => {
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

  const display = (flag: boolean | null) => flag === null ? 'Not configured' : flag ? 'On' : 'Off';

  return (
    <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 dark:border-[#2F3B32] dark:bg-[#1A201B]" aria-labelledby="admin-guest-diagnostics">
      <h3 id="admin-guest-diagnostics" className="font-bold">Guest feature diagnostics</h3>
      <p className="mt-2 text-sm">See how loyalty, feedback, suggestions and offers are configured without opening diner records.</p>
      <button type="button" className="min-h-11 underline" onClick={check} disabled={status === 'loading'}>
        {status === 'error' ? 'Retry guest diagnostics' : status === 'ready' ? 'Refresh guest diagnostics' : 'Check guest diagnostics'}
      </button>
      {status === 'loading' && <p role="status">Checking guest feature setup…</p>}
      {status === 'error' && <p role="alert">Diagnostics unavailable. Basic restaurant information is still available.</p>}
      {data && (
        <>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Loyalty program', display(data.loyalty_enabled)],
              ['Private feedback collection', display(data.feedback_enabled)],
              ['Public review link', data.review_link_configured ? 'Configured' : 'Not configured'],
              ['Menu recommendations', display(data.recommendations_enabled)],
              ['Offers switched on', data.offers_switched_on],
            ].map(([label, value]) => (
              <div key={label}><dt className="opacity-70">{label}</dt><dd className="font-semibold">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-3 text-xs">Checked {new Date(data.checked_at).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })} PKT. These are setup indicators. Offer schedules and stock can still prevent an offer appearing. This check does not verify loyalty earning, review submission or recommendation performance.</p>
        </>
      )}
    </section>
  );
}
