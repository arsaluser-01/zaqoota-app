import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { button, listenForQueueWake } from '../service/service';
import { OwnerServiceMonitorView } from './OwnerServiceMonitorView';
import { summarizeOwnerRoster, summarizeOwnerService, summarizeRecentService } from './ownerServiceMonitorData';

type Summary = ReturnType<typeof summarizeOwnerService>;
type View = { status: 'loading' | 'ready' | 'error' | 'denied'; summary?: Summary; updatedAt?: number; billingAvailable?: boolean; roster?: ReturnType<typeof summarizeOwnerRoster>; recent?: ReturnType<typeof summarizeRecentService> };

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
      const deadline = window.setTimeout(() => {
        if (inFlight !== controller || !apply()) return;
        controller.abort();
        inFlight = undefined;
        // A timed-out refresh hasn't completed the authorization recheck.
        setView({ status: 'error' });
      }, 10000);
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
        const [queue, service, floor, roster] = await Promise.all([
          readQueue(),
          client.rpc('service_queue', args).abortSignal(signal),
          Promise.resolve(client.rpc('service_restaurants').abortSignal(signal)).catch(() => null),
          Promise.resolve(client.rpc('foodlantern_manager_floor_roster', args).abortSignal(signal)).catch(() => null),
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
          const selected = Array.isArray(floor?.data)
            ? floor.data.find(row => row?.id === restaurantId && row.owner === true && row.role === 'owner')
            : null;
          const configured = !floor?.error && Array.isArray(selected?.tables) &&
            selected.tables.every((table: unknown) => typeof table === 'string') ? selected.tables : null;
          const updatedAt = Date.now();
          setView({ status: 'ready', updatedAt,
            recent: summarizeRecentService(queue.data.sessions, queue.data.orders, updatedAt),
            billingAvailable: queue.data.sessions.some((row: unknown) => row && typeof row === 'object' && 'bill_state' in row),
            roster: roster && !roster.error ? summarizeOwnerRoster(roster.data) : null,
            summary: summarizeOwnerService(queue.data.sessions, queue.data.orders, service.data, configured) });
        }
      } catch {
        // A failed authorization check must not leave a previous snapshot visible.
        if (apply()) setView({ status: 'error' });
      } finally {
        window.clearTimeout(deadline);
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

  return <section aria-labelledby="owner-service-monitor" className="min-w-0 space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#152e2b] p-4 text-[#f8f3e8] sm:p-5">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#f6c66a]">Dine-in · Read only</p>
        <h2 id="owner-service-monitor" className="font-heading text-2xl font-extrabold">Service Monitor</h2>
        <p className="break-words text-sm">{restaurantName}</p>
      </div>
      <div className="flex flex-wrap gap-2">
      {view.status === 'ready' && <button type="button" className="min-h-11 rounded-xl border border-white/45 px-3 text-sm font-semibold" onClick={() => setRetry(value => value + 1)}>Refresh now</button>}
      <a className="inline-flex min-h-11 items-center rounded-xl border border-white/45 px-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-offset-2" href={`/staff?restaurant=${encodeURIComponent(restaurantId)}`}>Open Live Operations ↗</a></div>
    </header>
    {view.status === 'loading' && <p role="status">Loading service activity…</p>}
    {view.status === 'denied' && <p role="status">Service activity is unavailable for this account.</p>}
    {view.status === 'error' && <div className="space-y-2">
      <p role="status">{view.summary ? 'Showing last confirmed service activity. Could not refresh.' : 'Could not load service activity.'}</p>
      <button type="button" className={button} onClick={() => setRetry(value => value + 1)}>Retry service monitor</button>
    </div>}
    {view.summary && view.updatedAt !== undefined && <OwnerServiceMonitorView summary={view.summary}
      updatedAt={view.updatedAt} stale={view.status !== 'ready'} billingAvailable={view.billingAvailable === true} roster={view.roster ?? null} recent={view.recent} />}
  </section>;
}
