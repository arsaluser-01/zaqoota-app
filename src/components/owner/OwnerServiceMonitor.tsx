import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { button, listenForQueueWake, requestAgeMinutes } from '../service/service';
import { summarizeOwnerService } from './ownerServiceMonitorData';

type Summary = ReturnType<typeof summarizeOwnerService>;
type View = { status: 'loading' | 'ready' | 'error' | 'denied'; summary?: Summary };

export function OwnerServiceMonitor({ restaurantId, restaurantName }: { restaurantId: string; restaurantName: string }) {
  return <RestaurantMonitor key={restaurantId} restaurantId={restaurantId} restaurantName={restaurantName} />;
}

function RestaurantMonitor({ restaurantId, restaurantName }: { restaurantId: string; restaurantName: string }) {
  const [view, setView] = useState<View>({ status: 'loading' });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const client = supabase;
    if (!client) { setView({ status: 'error' }); return; }
    let inFlight: AbortController | undefined;
    let closed = false;
    async function refresh() {
      if (closed || document.hidden || inFlight || !client) return;
      const controller = new AbortController();
      inFlight = controller;
      const signal = controller.signal;
      const apply = () => !closed && !signal.aborted && !document.hidden;
      async function checkOwner(expectedUser?: string) {
        if (!client || !apply()) return null;
        const { data: { user }, error: authError } = await client.auth.getUser();
        if (!apply()) return null;
        if (authError && authError.status !== 401 && authError.status !== 403) throw authError;
        if (!user || authError || (expectedUser && expectedUser !== user.id)) return null;
        const { data, error } = await client.from('restaurant_members').select('role')
          .eq('restaurant_id', restaurantId).eq('user_id', user.id).abortSignal(signal).maybeSingle();
        if (!apply()) return null;
        if (error?.code === '42501') return null;
        if (error) throw error;
        return data?.role === 'owner' ? user.id : null;
      }

      try {
        const userId = await checkOwner();
        if (!apply()) return;
        if (!userId) { setView({ status: 'denied' }); return; }
        const args = { p_restaurant: restaurantId };
        const readQueue = async () => {
          const current = await client.rpc('foodlantern_staff_order_queue', args).abortSignal(signal);
          return current.error?.code === 'PGRST202' && apply()
            ? client.rpc('get_staff_order_queue', args).abortSignal(signal)
            : current;
        };
        const [queue, service] = await Promise.all([
          readQueue(),
          client.rpc('service_queue', args).abortSignal(signal),
        ]);
        if (!apply()) return;
        const stillOwner = await checkOwner(userId);
        if (!apply()) return;
        if (!stillOwner || queue.error?.code === '42501' || service.error?.code === '42501') {
          setView({ status: 'denied' });
        } else if (queue.error || service.error || !Array.isArray(queue.data?.sessions) ||
                   !Array.isArray(queue.data?.orders) || !Array.isArray(service.data)) {
          setView(previous => ({ ...previous, status: 'error' }));
        } else {
          setView({ status: 'ready', summary: summarizeOwnerService(queue.data.sessions, queue.data.orders, service.data) });
        }
      } catch {
        if (apply()) setView({ status: 'error' });
      } finally {
        if (inFlight === controller) inFlight = undefined;
      }
    }
    function wake() {
      if (document.hidden) {
        inFlight?.abort();
        inFlight = undefined;
        setView({ status: 'loading' });
      } else {
        void refresh();
      }
    }
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 15000);
    const stopWake = listenForQueueWake(window, document, wake);
    return () => {
      closed = true;
      inFlight?.abort();
      window.clearInterval(timer);
      stopWake();
    };
  }, [restaurantId, retry]);

  const summary = view.summary;
  return <section aria-labelledby="owner-service-monitor" className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 id="owner-service-monitor" className="font-heading text-xl font-extrabold">Service Monitor</h2>
        <p className="break-words text-sm">{restaurantName}</p>
      </div>
      <a className={button + ' inline-flex items-center'} href={`/staff?restaurant=${encodeURIComponent(restaurantId)}`}>Open Live Operations</a>
    </header>
    {view.status === 'loading' && <p role="status">Loading service activity…</p>}
    {view.status === 'denied' && <p role="status">Service activity is unavailable for this account.</p>}
    {view.status === 'error' && <div className="space-y-2">
      <p role="status">{summary ? 'Showing last confirmed service activity. Could not refresh.' : 'Could not load service activity.'}</p>
      <button type="button" className={button} onClick={() => setRetry(value => value + 1)}>Retry service monitor</button>
    </div>}
    {summary && <>
      <dl className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        {[
          ['Open tables', summary.openTables],
          ['Awaiting confirmation', summary.incoming],
          ['Oldest waiting ticket', summary.oldest ? `${requestAgeMinutes(summary.oldest)} min` : '—'],
          ['Recent unresolved requests', summary.pending],
        ].map(([label, value]) => <div key={label} className="min-w-0 rounded-xl border border-current/15 p-3">
          <dt className="text-xs">{label}</dt><dd className="font-heading text-xl font-bold tabular-nums">{value}</dd>
        </div>)}
      </dl>
      <p className="text-xs">Requests cover the past four hours. {summary.requestLimitReached ? 'The latest 250 returned requests reached the queue limit, so this count may be partial.' : 'The count may be partial if the queue reaches its 250-row limit.'}</p>
      {summary.rows.length === 0 ? <p>No open visits or unresolved service requests.</p> :
        <div className="space-y-2">{summary.rows.map(row =>
          <details key={row.table} className="min-w-0 rounded-xl border border-current/15 px-3">
            <summary className="min-h-11 cursor-pointer break-words py-3 text-sm font-bold">
              Table {row.table} · {row.open ? 'Active visit' : 'No active visit'} · {row.tickets.length} waiting · {row.requests.length} requests
            </summary>
            <div className="space-y-2 pb-3 text-sm">
              {row.tickets.length > 0 && <ul aria-label="Waiting tickets">{row.tickets.map(ticket =>
                <li key={`${ticket.batch}-${ticket.createdAt}`}>Order {ticket.batch} · {requestAgeMinutes(ticket.createdAt)} min waiting</li>
              )}</ul>}
              {row.requests.length > 0 && <ul aria-label="Unresolved service requests">{row.requests.map(request =>
                <li key={request.id}>{({ waiter: 'Call waiter', water: 'Water', bill: 'Bill', assistance: 'Assistance' })[request.kind]} · {request.status === 'pending' ? 'Waiting for staff' : 'In progress'}</li>
              )}</ul>}
              {!row.tickets.length && !row.requests.length && <p>No orders or requests waiting at this table.</p>}
            </div>
          </details>
        )}</div>}
    </>}
  </section>;
}
