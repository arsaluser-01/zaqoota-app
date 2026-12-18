import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { withTableConnectionDeadline } from '../../lib/tableConnectionDeadline';
import { button } from './service';

type Ticket = {
  id: string; table_label: string; dish_name: string; status: 'queued' | 'served' | 'cancelled';
  created_at: string; can_cancel: boolean; can_serve: boolean;
};

export function rewardTicketsForTable(tickets: readonly Ticket[], table?: string | null) {
  return tickets.filter(ticket => ticket.status === 'queued' && (!table || ticket.table_label === table));
}

export default function StaffRewardTickets({ restaurant, table, canCancel }: {
  restaurant: string; table?: string | null; canCancel: boolean;
}) {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const controlRef = useRef<AbortController | null>(null);
  const readRef = useRef<() => Promise<void>>(async () => {});
  const mutating = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    const control = new AbortController();
    controlRef.current = control;
    async function read() {
      const request = ++generation.current;
      try {
        const { data, error: failed } = await withTableConnectionDeadline(async signal =>
          client!.rpc('foodlantern_staff_reward_tickets', { p_restaurant: restaurant }).abortSignal(signal), control.signal);
        if (control.signal.aborted || request !== generation.current) return;
        if (failed || !Array.isArray(data?.tickets)) throw failed || new Error('No reward feed');
        setTickets(data.tickets as Ticket[]);
        setError(false);
      } catch {
        if (control.signal.aborted || request !== generation.current) return;
        setTickets(null);
        setError(true);
      }
    }
    const refresh = () => { if (!document.hidden && !mutating.current) void read(); };
    readRef.current = read;
    refresh();
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
      control.abort();
    };
  }, [restaurant]);

  async function update(ticket: Ticket, action: 'serve' | 'cancel') {
    const client = supabase;
    const control = controlRef.current;
    if (!client || !control || !tickets || mutating.current || (action === 'cancel' ? !canCancel || !ticket.can_cancel : !ticket.can_serve)) return;
    mutating.current = true;
    generation.current++;
    setBusy(true);
    setMessage('');
    try {
      const { data, error: failed } = await withTableConnectionDeadline(async signal =>
        client.rpc('foodlantern_staff_reward_ticket_action', {
          p_restaurant: restaurant, p_ticket_id: ticket.id, p_action: action,
        }).abortSignal(signal), control.signal);
      if (!control.signal.aborted) {
        if (failed || data?.status !== (action === 'serve' ? 'served' : 'cancelled')) throw failed || new Error('Reward result not confirmed');
        setMessage(action === 'serve' ? 'Complimentary dish marked served.' : 'Request cancelled. The diner’s stamps were returned.');
      }
    } catch {
      if (!control.signal.aborted) setMessage('Could not confirm the result. Check the refreshed reward list before trying again.');
    } finally {
      if (!control.signal.aborted) {
        setCancelId(null);
        await readRef.current();
        mutating.current = false;
        setBusy(false);
      }
    }
  }
  const pending = rewardTicketsForTable(tickets ?? [], table);
  return <section aria-label="Complimentary rewards" className="space-y-3 rounded-xl border border-current/20 p-3">
    <h3 className="font-semibold">Complimentary rewards{pending.length ? ' (' + pending.length + ')' : ''}</h3>
    <p className="text-sm">No charge or bill. Only serve when the diner is at the table.</p>
    {message && <p className="text-sm" role="status">{message}</p>}
    {error && <p role="status" className="text-sm">Couldn’t check reward requests. <button type="button" className={button} disabled={busy} onClick={() => void readRef.current()}>Retry</button></p>}
    {!tickets && !error && <p role="status" className="text-sm">Checking reward requests…</p>}
    {tickets && !pending.length && <p className="text-sm">No reward dishes waiting to be served.</p>}
    {pending.length > 0 && <ul className="grid gap-2 sm:grid-cols-2">{pending.map(ticket => <li key={ticket.id} className="space-y-2 rounded-xl border border-current/20 p-3">
      <p className="text-xs font-semibold" dir="auto">Table {ticket.table_label} · Reward · No charge</p>
      <p className="font-semibold" dir="auto">1 × {ticket.dish_name}</p>
      <div className="flex flex-wrap gap-2">
        {ticket.can_serve && <button type="button" className={button} disabled={busy} onClick={() => void update(ticket, 'serve')}>Mark served</button>}
        {canCancel && ticket.can_cancel && cancelId !== ticket.id && <button type="button" className={button} disabled={busy} onClick={() => setCancelId(ticket.id)}>Cancel…</button>}
        {canCancel && ticket.can_cancel && cancelId === ticket.id && <>
          <p className="basis-full text-sm">Cancel only if the dish won’t be served. This returns the stamps.</p>
          <button type="button" className={button} disabled={busy} onClick={() => void update(ticket, 'cancel')}>Cancel and return stamps</button>
          <button type="button" className={button} disabled={busy} onClick={() => setCancelId(null)}>Keep ticket</button>
        </>}
      </div>
    </li>)}</ul>}
  </section>;
}
