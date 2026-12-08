import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { readOperatorOperationsDiagnostics, type OperatorOperationsDiagnostics } from '../../lib/operator';

export default function AdminOperationsDiagnostics({ restaurant, onAccessLost }: {
  restaurant: string;
  onAccessLost: () => void;
}) {
  const [request, setRequest] = useState(0);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [snapshot, setSnapshot] = useState<{ restaurant: string; data: OperatorOperationsDiagnostics } | null>(null);
  const data = snapshot?.restaurant === restaurant ? snapshot.data : null;

  useEffect(() => {
    if (!request || !supabase) return;
    let current = true;
    void readOperatorOperationsDiagnostics(supabase, restaurant).then((result) => {
      if (!current) return;
      setSnapshot({ restaurant, data: result });
      setStatus('ready');
    }).catch((e) => {
      if (!current) return;
      setStatus('error');
      if (['42501', 'PGRST301', 'PGRST302', 'PGRST303'].includes(e?.code)) {
        setSnapshot(null);
        onAccessLost();
      }
    });
    return () => { current = false; };
  }, [request, restaurant, onAccessLost]);

  function check() {
    if (status === 'loading') return;
    if (!supabase) {
      setStatus('error');
      return;
    }
    setStatus('loading');
    setRequest((n) => n + 1);
  }

  return (
    <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 dark:border-[#2F3B32] dark:bg-[#1A201B]" aria-labelledby="admin-operations-diagnostics">
      <h3 id="admin-operations-diagnostics" className="font-bold">Order, service and staffing diagnostics</h3>
      <p className="mt-2 text-sm">Check an aggregate snapshot without changing orders, service requests or staff shifts.</p>
      <button type="button" className="min-h-11 underline aria-disabled:opacity-50" onClick={check} aria-disabled={status === 'loading'}>
        {status === 'error' ? 'Retry operations diagnostics' : status === 'ready' ? 'Refresh operations diagnostics' : 'Check operations diagnostics'}
      </button>
      <p role="status">{status === 'loading'
        ? data ? 'Checking restaurant operations. Showing the last confirmed snapshot…' : 'Checking restaurant operations…'
        : status === 'error'
          ? data ? 'Could not refresh operations diagnostics. Showing the last confirmed snapshot.'
            : 'Diagnostics unavailable. Basic restaurant information is still available.'
          : status === 'ready' && data ? 'Operations diagnostics are current as of the check below.' : ''}</p>
      {data && (
        <>
          <div className="mt-3 grid gap-5 text-sm lg:grid-cols-3">
            {[
              { title: 'Order batches placed in the last 24 hours', counts: [
                ['Awaiting confirmation', data.orders.submitted], ['Confirmed', data.orders.confirmed],
                ['Served', data.orders.served], ['Cancelled', data.orders.cancelled],
              ] },
              { title: 'Open service requests from the last 4 hours', counts: [
                ['Pending', data.requests.pending], ['Accepted', data.requests.accepted],
              ] },
              { title: 'Configured waiter availability', counts: [
                ['Available', data.staff.available], ['On break', data.staff.break], ['Off shift', data.staff.off_shift],
              ] },
            ].map(({ title, counts }) => (
              <div key={title}>
                <h4 className="font-semibold">{title}</h4>
                <dl className="mt-2 space-y-1">
                  {counts.map(([label, count]) => (
                    <div key={label} className="flex justify-between gap-3">
                      <dt className="opacity-70">{label}</dt><dd className="font-semibold">{count}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs">
            Checked {new Date(data.checked_at).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })} PKT.
            This is not the live staff queue. Availability is configured, not a presence check.
          </p>
        </>
      )}
    </section>
  );
}
