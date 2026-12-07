import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { formatPrice } from '../../lib/currency';
import { createOrderQueueRefreshGate } from '../../lib/orderQueueRefresh';
import type { TableOrderBatch } from '../../lib/tableOrders';
import type { ServiceRole } from './service';
import { button } from './service';
import StaffAssistedOrder from './StaffAssistedOrder';
import { staffOrderStatus, staffSessionGroups } from './staffWorkspace';

type StaffSession = { id: string; table_key: string; status: 'open' | 'closed'; opened_at: string; estimated_total: number };
type StaffQueue = { orders: TableOrderBatch[]; sessions: StaffSession[] };

export default function StaffOrderQueue({ restaurant, role, tableScope = '' }: { restaurant: string; role: ServiceRole; tableScope?: string }) {
  const [queue, setQueue] = useState<StaffQueue | null>(null);
  const [connection, setConnection] = useState('Loading orders…');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [refreshGate] = useState(createOrderQueueRefreshGate);
  const active = useRef(false);
  const canClose = role === 'owner' || role === 'manager';

  const refresh = useCallback(async () => {
    if (!supabase || document.hidden || !active.current) return;
    const acceptResult = refreshGate.begin();
    try {
      const { data, error } = await supabase.rpc('get_staff_order_queue', { p_restaurant: restaurant });
      if (!active.current || !acceptResult()) return;
      if (error) {
        if (error.code === '42501') {
          setQueue(null);
          setConnection('Restaurant access unavailable');
        } else setConnection('Could not refresh orders. Retrying…');
        return;
      }
      if (!Array.isArray(data?.orders) || !Array.isArray(data?.sessions)) {
        setConnection('Could not refresh orders. Retrying…');
        return;
      }
      setQueue(data as StaffQueue);
      setConnection('Refreshing automatically');
    } catch {
      if (active.current && acceptResult()) setConnection('Could not refresh orders. Retrying…');
    }
  }, [refreshGate, restaurant]);

  useEffect(() => {
    active.current = true;
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, 15000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active.current = false;
      refreshGate.invalidate();
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [refresh, refreshGate]);

  async function transition(batch: TableOrderBatch, action: 'accept' | 'serve' | 'cancel') {
    if (!supabase || busy) return;
    const reason = reasons[batch.id]?.trim() ?? '';
    if (action === 'cancel' && !reason) { setNotice('Add a brief reason before cancelling this order.'); return; }
    setBusy(batch.id);
    setNotice('');
    try {
      const { data, error } = await supabase.rpc('transition_table_order', {
        p_restaurant: restaurant, p_batch: batch.id, p_action: action, p_reason: action === 'cancel' ? reason : null,
      });
      if (error || !data) setNotice(error?.code === '42501' ? 'You are not assigned to this table.' : 'The order changed or could not be updated. Refreshing…');
    } catch {
      setNotice('Could not confirm the order update. Check the latest order status before retrying.');
    } finally {
      setBusy(null);
      void refresh();
    }
  }

  async function closeSession(session: StaffSession) {
    if (!supabase || busy) return;
    setBusy(session.id);
    setNotice('');
    try {
      const { data, error } = await supabase.rpc('close_table_order_session', { p_restaurant: restaurant, p_session: session.id });
      if (error || !data) setNotice(/open orders/i.test(error?.message ?? '') ? 'Serve or cancel open orders before closing this table.' : 'Could not close this table session.');
    } catch {
      setNotice('Could not confirm the table closure. Check the latest session status before retrying.');
    } finally {
      setBusy(null);
      void refresh();
    }
  }

  const groups = queue ? staffSessionGroups(queue.sessions, queue.orders, tableScope) : null;
  const renderSession = ({ session, orders }: { session: StaffSession; orders: TableOrderBatch[] }) => {
      const hasOpenOrders = orders.some(order => order.status === 'submitted' || order.status === 'confirmed');
      return <article key={session.id} className="space-y-3 rounded-2xl border border-[#E6E2D8] bg-white p-4 dark:border-[#2F3B32] dark:bg-[#1A201B]">
        <header className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wide text-[#636D64] dark:text-[#9BA69C]">Table {session.table_key} · {session.status === 'open' ? 'Active session' : 'Closed session'}</p>
          <p className="text-xs text-[#636D64] dark:text-[#9BA69C]">Opened <time dateTime={session.opened_at}>{new Date(session.opened_at).toLocaleString()}</time></p>
          <p className="text-sm font-bold">{session.status === 'open' ? 'Running estimate' : 'Recorded estimate'}: {formatPrice(session.estimated_total)}</p></div>
          {canClose && session.status === 'open' && <button type="button" className={button} disabled={busy !== null || hasOpenOrders} onClick={() => void closeSession(session)}>
            {busy === session.id ? 'Closing…' : 'Close table session'}
          </button>}
        </header>
        {orders.length === 0 && <p className="text-sm text-[#636D64] dark:text-[#9BA69C]">No order batches in this session yet.</p>}
        {orders.map(order => <section key={order.id} className="space-y-2 rounded-xl border border-current/15 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Batch {order.batch_no} · {staffOrderStatus[order.status]}</h3>
            <span className="text-sm font-extrabold">{formatPrice(order.estimated_total)}</span></div>
          {order.submitted_by && <p className="text-xs font-semibold text-[#636D64] dark:text-[#9BA69C]">Entered by {order.submitted_by_name || 'restaurant staff'}</p>}
          <ul className="space-y-2 text-sm">{order.lines.map(line => <li key={line.id}><span>{line.quantity} × {line.name} · {formatPrice(line.line_total)}</span>{line.preparation_note && <span className="mt-0.5 block rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">Prep: {line.preparation_note}</span>}</li>)}</ul>
          {session.status === 'open' && order.status === 'submitted' && <button type="button" className={button + ' bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'} disabled={busy !== null} onClick={() => void transition(order, 'accept')}>{busy === order.id ? 'Saving…' : 'Confirm order'}</button>}
          {session.status === 'open' && order.status === 'confirmed' && <button type="button" className={button + ' bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'} disabled={busy !== null} onClick={() => void transition(order, 'serve')}>{busy === order.id ? 'Saving…' : 'Mark served'}</button>}
          {session.status === 'open' && (order.status === 'submitted' || order.status === 'confirmed') && <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <label className="space-y-1 text-xs font-semibold"><span>Cancellation reason</span><input className="min-h-11 w-full rounded-xl border border-current/25 bg-transparent px-3 text-sm" maxLength={240} value={reasons[order.id] ?? ''} onChange={event => setReasons(previous => ({ ...previous, [order.id]: event.target.value }))} placeholder="Required for cancellation" /></label>
            <button type="button" className={button + ' self-end border-rose-500/40 text-rose-700 dark:text-rose-300'} disabled={busy !== null} onClick={() => void transition(order, 'cancel')}>Cancel batch</button>
          </div>}
          {order.cancellation_reason && <p className="text-xs text-rose-700 dark:text-rose-300">Cancelled: {order.cancellation_reason}</p>}
        </section>)}
      </article>;
  };
  return <section aria-labelledby="staff-order-queue-title" className="space-y-4">
    <div><h2 id="staff-order-queue-title" className="font-heading text-lg font-extrabold">{tableScope ? `Table ${tableScope} orders` : 'All table orders'}</h2>
      <p role="status" className="mt-1 text-xs text-[#636D64] dark:text-[#9BA69C]">{connection} · Updates check every 15 seconds</p>
      <p className="mt-1 text-xs text-[#636D64] dark:text-[#9BA69C]">Running totals are estimates; the restaurant POS remains the final bill.</p></div>
    {notice && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm">{notice}</p>}
    {groups && <section className="space-y-3" aria-labelledby="staff-active-sessions">
      <h3 id="staff-active-sessions" className="font-heading font-extrabold">Active sessions</h3>
      {groups.active.length === 0 && <p className="rounded-xl bg-[#F3EFEA] p-4 text-sm dark:bg-[#242D26]">{tableScope ? 'No active session for this table.' : 'No active table sessions.'}</p>}
      {groups.active.map(renderSession)}
    </section>}
    {groups && groups.history.length > 0 && <details className="space-y-3 rounded-2xl border border-current/15 p-3">
      <summary className="cursor-pointer font-bold">Recent closed sessions ({groups.history.length})</summary>
      {groups.history.map(renderSession)}
    </details>}
    <StaffAssistedOrder key={JSON.stringify([restaurant, tableScope])} restaurant={restaurant} tableScope={tableScope} onSubmitted={() => void refresh()} />
  </section>;
}
