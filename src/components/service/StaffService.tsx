import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CheckCheck, ClipboardList, Clock3, LayoutGrid, ListTodo, Utensils, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { actions, button, input, statuses, type ServiceRequest, type ServiceRestaurant } from './service';
import { LoyaltyOperator } from '../LoyaltyOperator';
import StaffOrderQueue from './StaffOrderQueue';

export default function StaffService({ userId, onLogout }: { userId: string; onLogout: () => void }) {
  const params = new URLSearchParams(location.search);
  const [restaurants, setRestaurants] = useState<ServiceRestaurant[] | null>(null);
  const [selection, setSelection] = useState(params.get('restaurant') || '');
  const [invite, setInvite] = useState(() => new URLSearchParams(location.hash.slice(1)).get('invite'));
  const [notice, setNotice] = useState('');
  const [joining, setJoining] = useState(false);
  const restaurant = restaurants?.find(row => row.id === selection) || restaurants?.[0];

  const loadRestaurants = useCallback(async () => {
    const { data, error } = await supabase!.rpc('service_restaurants');
    if (error) setNotice('Could not load your restaurants.');
    else setRestaurants(data);
  }, []);

  useEffect(() => { void loadRestaurants(); }, [loadRestaurants]);

  async function join() {
    setJoining(true);
    try {
      const { data, error } = await supabase!.rpc('service_redeem_invite', { p_token: invite });
      if (error || !data) {
        setNotice('This invitation is unavailable or has expired.');
        return;
      }
      history.replaceState(history.state, '', location.pathname + location.search);
      setInvite(null);
      setSelection(data);
      setNotice('');
      await loadRestaurants();
    } finally {
      setJoining(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#FAF8F5] px-3 py-4 text-[#1C2520] dark:bg-[#131714] dark:text-[#F5F2EB] sm:px-6 sm:py-7">
      <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#E6E2D8] bg-white px-4 py-3 shadow-sm dark:border-[#2F3B32] dark:bg-[#1A201B] sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#283618] text-[#EADCB9] dark:bg-[#C5A059] dark:text-[#131714]"><Utensils aria-hidden="true" size={20} /></span>
          <div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#636D64] dark:text-[#9BA69C]">Zaqoota · Team</p><h1 className="font-heading text-lg font-extrabold">Service workspace</h1></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {restaurant?.owner && <a className={button} href="/owner">Owner dashboard</a>}
          <button className={button} onClick={onLogout}>Sign out</button>
        </div>
      </header>
      {restaurant && <section className="rounded-3xl bg-[#283618] p-5 text-[#FAF8F5] shadow-sm dark:border dark:border-[#C5A059]/30 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-xs font-bold uppercase tracking-widest text-[#EADCB9]">{restaurant.role === 'owner' ? 'Owner operations' : restaurant.role === 'manager' ? 'Manager operations' : 'Waiter shift'}</p>
            <h2 className="mt-1 font-heading text-2xl font-extrabold sm:text-3xl">{restaurant.name}</h2>
            <p className="mt-2 max-w-xl text-sm text-[#FAF8F5]/80">{restaurant.role === 'owner' ? 'Monitor table requests and manage your service team.' : restaurant.role === 'manager' ? 'Oversee requests, table assignments and waiter activity.' : 'Your assigned tables and service queue, at a glance.'}</p>
          </div>
          {restaurants && restaurants.length > 1 && <label className="min-w-[180px] space-y-1 text-xs font-semibold text-[#FAF8F5]/80"><span>Restaurant</span>
            <select className="min-h-[44px] w-full rounded-xl border border-[#E6E2D8] bg-white px-3 text-sm text-[#1C2520] dark:border-white/25 dark:bg-[#1B211C] dark:text-white" value={restaurant.id} onChange={event => setSelection(event.target.value)}>
              {restaurants.map(row => <option className="text-black" key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </label>}
        </div>
      </section>}
      {invite && <button className={button} disabled={joining} onClick={() => void join()}>Accept staff invitation</button>}
      {notice && <p role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm">{notice}</p>}
      {!restaurant && !notice && <div role="status" className="rounded-3xl border border-[#E6E2D8] bg-white p-6 text-sm dark:border-[#2F3B32] dark:bg-[#1A201B]">{restaurants ? 'Ask your restaurant owner for a staff invitation.' : 'Loading your service workspace…'}</div>}
      {restaurant && (
        <>
          {restaurant.role !== 'owner' && <StaffIdentity key={'identity-' + restaurant.id} restaurant={restaurant} onSaved={loadRestaurants} />}
          <Queue key={restaurant.id} restaurant={restaurant} userId={userId} />
        </>
      )}
      </div>
    </main>
  );
}

type ManagerData = { tables: string[]; staff: { id: string; email: string; display_name: string | null; role: 'waiter'; tables: string[]; open_requests: number }[] };

function StaffIdentity({ restaurant, onSaved }: { restaurant: ServiceRestaurant; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(restaurant.display_name ?? '');
  const [editing, setEditing] = useState(!restaurant.display_name);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setName(restaurant.display_name ?? ''); setEditing(!restaurant.display_name); }, [restaurant.display_name]);
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const { error } = await supabase!.rpc('service_set_display_name', { p_restaurant: restaurant.id, p_name: name.trim() });
      if (error) setMessage('Could not save your staff name.');
      else { setEditing(false); await onSaved(); }
    } finally { setBusy(false); }
  }
  return <section className="rounded-2xl border border-[#E6E2D8] bg-white px-4 py-3 dark:border-[#2F3B32] dark:bg-[#1A201B]">
    {editing ? <form className="flex flex-wrap items-end gap-2" onSubmit={save}>
      <label className="min-w-[180px] flex-1 space-y-1"><span className="text-xs font-semibold">Your name shown to the team</span>
        <input className={input} value={name} onChange={event => setName(event.target.value)} maxLength={60} required placeholder="e.g. Ahmed" /></label>
      <button className={button} disabled={busy}>{busy ? 'Saving…' : 'Save name'}</button>
      {restaurant.display_name && <button type="button" className={button} onClick={() => { setName(restaurant.display_name ?? ''); setEditing(false); }}>Cancel</button>}
    </form> : <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm">Signed in as <strong>{restaurant.display_name}</strong></p><button className={button} onClick={() => setEditing(true)}>Edit name</button></div>}
    {message && <p role="alert" className="mt-2 text-sm">{message}</p>}
  </section>;
}

function Queue({ restaurant, userId }: { restaurant: ServiceRestaurant; userId: string }) {
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null);
  const [connection, setConnection] = useState('Connecting…');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [sound, setSound] = useState(false);
  const [managerData, setManagerData] = useState<ManagerData | null>(null);
  const [dispatchTargets, setDispatchTargets] = useState<Record<string, string>>({});
  const [view, setView] = useState<'requests' | 'orders' | 'tables' | 'loyalty'>('requests');
  const audio = useRef<AudioContext | null>(null);
  const refresh = useRef<() => void>(() => {});

  useEffect(() => {
    let active = true;
    let loading = false;
    let refreshAgain = false;
    let knownPending: Set<string> | undefined;
    const client = supabase!;
    const load = async () => {
      if (!active || document.hidden) return;
      if (loading) {
        refreshAgain = true;
        return;
      }
      loading = true;
      try {
        const { data, error } = await client.rpc('service_queue', { p_restaurant: restaurant.id });
        if (!active) return;
        if (error) {
          if (error.code === '42501') {
            setRequests(null);
            setConnection('Restaurant access unavailable');
          } else setConnection('Queue could not refresh. Retrying…');
          return;
        }
        const rows: ServiceRequest[] = data;
        const pending = new Set(rows.filter(row => row.status === 'pending').map(row => row.id));
        if (knownPending && [...pending].some(id => !knownPending!.has(id)) && audio.current?.state === 'running') {
          playAlert(audio.current);
        }
        knownPending = pending;
        setRequests(rows);
        setConnection(live ? 'Live updates' : 'Refreshing automatically');
      } finally {
        loading = false;
        if (refreshAgain) {
          refreshAgain = false;
          void load();
        }
      }
    };
    let live = false;
    refresh.current = () => { void load(); };
    const channel = client.channel('table-service:' + restaurant.id, { config: { private: true } })
      .on('broadcast', { event: 'queue_changed' }, refresh.current)
      .subscribe(status => {
        if (!active) return;
        live = status === 'SUBSCRIBED';
        setConnection(live ? 'Live updates' : 'Refreshing automatically');
        if (live) void load();
      });
    void load();
    const timer = window.setInterval(() => { void load(); }, 15000);
    window.addEventListener('online', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      refresh.current = () => {};
      void client.removeChannel(channel);
      window.clearInterval(timer);
      window.removeEventListener('online', load);
      document.removeEventListener('visibilitychange', load);
      if (audio.current) void audio.current.close();
      audio.current = null;
    };
  }, [restaurant.id]);

  const loadManagerData = useCallback(async () => {
    if (restaurant.role === 'waiter') return;
    const { data, error } = await supabase!.rpc('service_manager_settings', { p_restaurant: restaurant.id });
    if (!error) setManagerData(data);
  }, [restaurant.id, restaurant.role]);
  useEffect(() => { void loadManagerData(); }, [loadManagerData]);

  async function toggleSound() {
    if (sound) {
      if (audio.current) await audio.current.suspend();
      setSound(false);
      return;
    }
    try {
      const context = audio.current ?? new AudioContext();
      audio.current = context;
      await context.resume();
      playAlert(context);
      setSound(true);
      setMessage('');
    } catch {
      setMessage('Sound is unavailable on this device.');
    }
  }

  async function update(row: ServiceRequest) {
    setBusy(row.id);
    setMessage('');
    try {
      const { data, error } = await supabase!.rpc('service_transition', {
        p_restaurant: restaurant.id, p_request: row.id, p_complete: row.status === 'accepted',
      });
      if (error || !data) setMessage('Could not update this request. Check its latest status.');
      refresh.current();
    } finally {
      setBusy(null);
    }
  }

  async function escalate(row: ServiceRequest) {
    setBusy(row.id); setMessage('');
    try {
      const { data, error } = await supabase!.rpc('service_escalate_request', { p_restaurant: restaurant.id, p_request: row.id });
      if (error || !data) setMessage('Could not escalate this request. Refresh and try again.');
      refresh.current();
    } finally { setBusy(null); }
  }

  async function dispatch(row: ServiceRequest) {
    const target = dispatchTargets[row.id];
    if (!target) { setMessage('Choose a waiter who is assigned to this table.'); return; }
    setBusy(row.id); setMessage('');
    try {
      const { data, error } = await supabase!.rpc('service_dispatch_request', {
        p_restaurant: restaurant.id, p_request: row.id, p_user: target,
      });
      if (error || !data) setMessage('Could not dispatch this request. Refresh and check the table assignment.');
      await loadManagerData();
      refresh.current();
    } finally { setBusy(null); }
  }

  const rows = requests ?? [];
  const pendingCount = rows.filter(row => row.status === 'pending').length;
  const mineCount = rows.filter(row => row.accepted_by === userId && row.status === 'accepted').length;
  const doneCount = rows.filter(row => row.status === 'completed').length;
  const byTable = [...rows.reduce((map, row) => map.set(row.table_key, [...(map.get(row.table_key) ?? []), row]), new Map<string, ServiceRequest[]>())];

  return (
    <section aria-labelledby="service-queue" className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard icon={<Clock3 size={18} />} label="Waiting" value={pendingCount} tone="amber" />
        <SummaryCard icon={<Users size={18} />} label="Accepted by me" value={mineCount} tone="olive" />
        <SummaryCard icon={<CheckCheck size={18} />} label="Recently completed" value={doneCount} tone="green" />
      </div>
      <div className="overflow-hidden rounded-3xl border border-[#E6E2D8] bg-white shadow-sm dark:border-[#2F3B32] dark:bg-[#1A201B]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2D8] px-4 py-4 dark:border-[#2F3B32] sm:px-6">
          <div><h2 id="service-queue" className="font-heading text-lg font-extrabold">Service requests</h2>
            <p role="status" className="mt-1 text-xs text-[#636D64] dark:text-[#9BA69C]">{connection}</p></div>
          <button className={`${button} ${sound ? 'border-[#C5A059] bg-[#EEF3E9] dark:bg-[#242D26]' : ''}`} aria-pressed={sound} onClick={() => void toggleSound()}>
            {sound ? 'Sound on · Mute' : 'Enable sound'}
          </button>
        </div>
        {message && <p role="alert" className="m-4 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">{message}</p>}
        <nav aria-label="Staff workspace" className="flex gap-2 overflow-x-auto border-b border-[#E6E2D8] px-4 py-3 dark:border-[#2F3B32] sm:px-6">
          <button className={`${button} ${view === 'requests' ? 'bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]' : ''}`} aria-current={view === 'requests' ? 'page' : undefined} onClick={() => setView('requests')}><ListTodo className="mr-2 inline" size={16} />Requests</button>
          <button className={`${button} ${view === 'orders' ? 'bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]' : ''}`} aria-current={view === 'orders' ? 'page' : undefined} onClick={() => setView('orders')}><ClipboardList className="mr-2 inline" size={16} />Orders</button>
          <button className={`${button} ${view === 'tables' ? 'bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]' : ''}`} aria-current={view === 'tables' ? 'page' : undefined} onClick={() => setView('tables')}><LayoutGrid className="mr-2 inline" size={16} />Table activity</button>
          <button className={`${button} ${view === 'loyalty' ? 'bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]' : ''}`} aria-current={view === 'loyalty' ? 'page' : undefined} onClick={() => setView('loyalty')}>Loyalty</button>
        </nav>
        {view === 'requests' ? <div className="space-y-3 p-4 sm:p-6">
          {requests === null && <p role="status" className="text-sm">Loading requests…</p>}
          {requests?.length === 0 && <div className="rounded-2xl bg-[#F3EFEA] p-5 dark:bg-[#242D26]"><p className="font-bold">You’re all caught up.</p><p className="mt-1 text-sm text-[#636D64] dark:text-[#9BA69C]">When a customer asks for help from a table QR, it will appear here.</p></div>}
          {rows.map(row => (
            <article id={'request-' + row.id} key={row.id} className="space-y-3 rounded-2xl border border-[#E6E2D8] p-4 dark:border-[#2F3B32] sm:flex sm:items-center sm:justify-between sm:gap-4">
              <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-[#636D64] dark:text-[#9BA69C]">Table {row.table_key} · {statuses[row.status]}</p>
                <h3 className="mt-1 break-words font-heading text-lg font-extrabold">{actions[row.kind]}</h3>
                <p className="mt-1 text-sm text-[#636D64] dark:text-[#9BA69C]">Requested <Timestamp value={row.created_at} />{row.accepted_at && <> · Accepted <Timestamp value={row.accepted_at} /></>}{row.accepted_by && <> by {row.accepted_by === userId ? 'you' : managerData?.staff.find(member => member.id === row.accepted_by)?.display_name || managerData?.staff.find(member => member.id === row.accepted_by)?.email || 'team member'}</>}{row.completed_at && <> · Completed <Timestamp value={row.completed_at} /></>}{row.completed_by && <> by {row.completed_by === userId ? 'you' : managerData?.staff.find(member => member.id === row.completed_by)?.display_name || managerData?.staff.find(member => member.id === row.completed_by)?.email || 'team member'}</>}</p>
                {row.escalated_at && <p className="mt-1 text-sm font-semibold text-amber-700 dark:text-amber-300">Escalated to manager</p>}
                {row.assigned_to && <p className="mt-1 text-sm">Dispatched to {managerData?.staff.find(member => member.id === row.assigned_to)?.display_name || managerData?.staff.find(member => member.id === row.assigned_to)?.email || 'assigned waiter'}</p>}</div>
              {(row.status === 'pending' || (row.status === 'accepted' && (restaurant.role !== 'waiter' || row.accepted_by === userId))) && (
                <button className={`${button} min-w-[124px] bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]`} disabled={busy !== null} onClick={() => void update(row)}>
                  {busy === row.id ? 'Saving…' : row.status === 'pending' ? 'Accept request' : 'Mark completed'}
                </button>
              )}
              {restaurant.role === 'waiter' && row.status !== 'completed' && !row.escalated_at && <button className={button} disabled={busy !== null} onClick={() => void escalate(row)}>Escalate to manager</button>}
              {restaurant.role !== 'waiter' && row.status !== 'completed' && <div className="flex flex-wrap gap-2">
                <select className={input + ' min-w-[150px]'} aria-label={'Dispatch table ' + row.table_key + ' request'} value={dispatchTargets[row.id] ?? ''}
                  onChange={event => setDispatchTargets(current => ({ ...current, [row.id]: event.target.value }))}>
                  <option value="">Choose waiter</option>{managerData?.staff.filter(member => member.tables.includes(row.table_key)).map(member => <option key={member.id} value={member.id}>{member.display_name || member.email}</option>)}
                </select>
                <button className={button} disabled={busy !== null || !managerData?.staff.some(member => member.tables.includes(row.table_key))} onClick={() => void dispatch(row)}>Dispatch / reassign</button>
              </div>}
            </article>
          ))}
        </div> : view === 'orders' ? <div className="space-y-3 p-4 sm:p-6"><StaffOrderQueue restaurant={restaurant.id} role={restaurant.role} /></div> : view === 'tables' ? <div className="space-y-3 p-4 sm:p-6">
          <p className="text-sm text-[#636D64] dark:text-[#9BA69C]">Tables shown here have requests in the current queue.</p>
          {byTable.length === 0 && <div className="rounded-2xl bg-[#F3EFEA] p-5 dark:bg-[#242D26]"><p className="font-bold">No table activity yet.</p><p className="mt-1 text-sm text-[#636D64] dark:text-[#9BA69C]">New table requests will be grouped here as they arrive.</p></div>}
          {byTable.map(([table, tableRows]) => <article key={table} className="rounded-2xl border border-[#E6E2D8] p-4 dark:border-[#2F3B32]">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wide text-[#636D64] dark:text-[#9BA69C]">Table</p><h3 className="font-heading text-xl font-extrabold">{table}</h3></div><span className="rounded-full bg-[#EEF3E9] px-3 py-1 text-sm font-bold text-[#283618] dark:bg-[#242D26] dark:text-[#EADCB9]">{tableRows.filter(row => row.status !== 'completed').length} open</span></div>
            <div className="mt-3 flex flex-wrap gap-2">{tableRows.map(row => <a key={row.id} href={'#request-' + row.id} onClick={() => setView('requests')} className="inline-flex min-h-[40px] items-center rounded-xl border border-current/15 px-3 text-sm font-semibold">{actions[row.kind]} · {statuses[row.status]}</a>)}</div>
          </article>)}
        </div> : <div className="p-4 sm:p-6"><LoyaltyOperator restaurant={restaurant.id} /></div>}
      </div>
      {restaurant.role !== 'waiter' && <ManagerOperations key={'manager-' + restaurant.id} restaurantId={restaurant.id} />}
      {restaurant.owner && <Settings key={'owner-' + restaurant.id} restaurantId={restaurant.id} />}
    </section>
  );
}

function SummaryCard({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: 'amber' | 'olive' | 'green' }) {
  const tones = { amber: 'bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200', olive: 'bg-[#EEF3E9] text-[#283618] dark:bg-[#242D26] dark:text-[#EADCB9]', green: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200' };
  return <div className="flex items-center gap-3 rounded-2xl border border-[#E6E2D8] bg-white p-4 dark:border-[#2F3B32] dark:bg-[#1A201B]"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</span><div><p className="text-xs font-semibold text-[#636D64] dark:text-[#9BA69C]">{label}</p><p className="text-2xl font-extrabold">{value}</p></div></div>;
}

function Timestamp({ value }: { value: string }) {
  return <time dateTime={value}>{new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>;
}

function ManagerOperations({ restaurantId }: { restaurantId: string }) {
  const [data, setData] = useState<ManagerData | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data: result, error } = await supabase!.rpc('service_manager_settings', { p_restaurant: restaurantId });
    if (error) setMessage('Manager controls could not be loaded.');
    else { setData(result); setMessage(''); }
  }, [restaurantId]);
  useEffect(() => { void load(); }, [load]);

  async function assign(userId: string, table: string, assigned: boolean) {
    setBusy(true);
    setMessage('');
    try {
      const { error } = await supabase!.rpc('service_assign_table', {
        p_restaurant: restaurantId, p_user: userId, p_table: table, p_assign: !assigned,
      });
      if (error) setMessage('Could not update this table assignment.');
      await load();
    } finally { setBusy(false); }
  }

  return <section className="space-y-4 rounded-3xl border border-[#E6E2D8] bg-white p-4 shadow-sm dark:border-[#2F3B32] dark:bg-[#1A201B] sm:p-6" aria-labelledby="manager-operations">
    <div><p className="text-xs font-bold uppercase tracking-widest text-[#9E7B35] dark:text-[#C5A059]">Operational management</p><h2 id="manager-operations" className="mt-1 font-heading text-xl font-extrabold">Waiter assignments</h2><p className="mt-1 text-sm text-[#636D64] dark:text-[#9BA69C]">Assign active tables. Waiters see requests only for their assigned tables.</p></div>
    {message && <p role="status" className="text-sm">{message}</p>}
    {!data && !message && <p role="status" className="text-sm">Loading roster…</p>}
    {data?.staff.length === 0 && <p className="rounded-2xl bg-[#F3EFEA] p-4 text-sm dark:bg-[#242D26]">No waiter accounts to assign yet. Invite a waiter from Owner controls.</p>}
    {data?.staff.map(member => <article key={member.id} className="space-y-3 rounded-2xl border border-[#E6E2D8] p-4 dark:border-[#2F3B32]">
      <h3 className="break-all font-semibold">{member.display_name || member.email}</h3><p className="break-all text-xs text-[#636D64] dark:text-[#9BA69C]">{member.email}</p>
      <p className="text-sm text-[#636D64] dark:text-[#9BA69C]">{member.tables.length} assigned tables · {member.open_requests} open requests</p>
      {data.tables.length === 0 && <p className="text-sm">Activate tables from Owner controls first.</p>}
      <div className="flex flex-wrap gap-2">{data.tables.map(table => {
        const assigned = member.tables.includes(table);
        return <button key={table} type="button" disabled={busy} aria-pressed={assigned} className={`${button} ${assigned ? 'bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]' : ''}`} onClick={() => void assign(member.id, table, assigned)}>
          Table {table} · {assigned ? 'Assigned' : 'Assign'}
        </button>;
      })}</div>
    </article>)}
  </section>;
}

function playAlert(context: AudioContext) {
  const tone = context.createOscillator();
  const volume = context.createGain();
  tone.frequency.value = 660;
  volume.gain.setValueAtTime(0.15, context.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.3);
  tone.connect(volume).connect(context.destination);
  tone.start();
  tone.stop(context.currentTime + 0.3);
}

type OwnerSettings = {
  enabled: boolean;
  tables: string[];
  staff: { id: string; email: string; role: 'manager' | 'waiter'; tables: string[]; display_name: string | null }[];
  invites: { id: string; expires_at: string; role: 'manager' | 'waiter' }[];
};

function Settings({ restaurantId }: { restaurantId: string }) {
  const [settings, setSettings] = useState<OwnerSettings | null>(null);
  const [table, setTable] = useState('');
  const [inviteRole, setInviteRole] = useState<'manager' | 'waiter'>('waiter');
  const [inviteLink, setInviteLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase!.rpc('service_settings', { p_restaurant: restaurantId });
    if (error) setMessage('Could not load service settings.');
    else setSettings(data);
  }, [restaurantId]);

  useEffect(() => { void load(); }, [load]);

  async function change(rpc: string, args: Record<string, unknown> = {}) {
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await supabase!.rpc(rpc, { p_restaurant: restaurantId, ...args });
      if (error) setMessage('Could not save the change.');
      else {
        if (rpc === 'service_make_invite') {
          setInviteLink(new URL('/staff#invite=' + data, location.origin).href);
          setInviteRole('waiter');
        }
        if (rpc === 'service_revoke_invite') setInviteLink('');
        if (rpc === 'service_set_table' && args.p_active) setTable('');
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  function addTable(event: FormEvent) {
    event.preventDefault();
    if (table.trim()) void change('service_set_table', { p_table: table.trim(), p_active: true });
  }

  return (
    <section className="space-y-4 rounded-3xl border border-[#E6E2D8] bg-white p-4 shadow-sm dark:border-[#2F3B32] dark:bg-[#1A201B] sm:p-6" aria-labelledby="service-settings">
      <div><p className="text-xs font-bold uppercase tracking-widest text-[#9E7B35] dark:text-[#C5A059]">Owner controls</p><h2 id="service-settings" className="mt-1 font-heading text-xl font-extrabold">Table service setup</h2><p className="mt-1 text-sm text-[#636D64] dark:text-[#9BA69C]">Manage active QR tables and invite your service team.</p></div>
      {message && <p role="alert">{message}</p>}
      {settings && (
        <>
          <button className={button} aria-pressed={settings.enabled} disabled={busy}
            onClick={() => void change('service_set_enabled', { p_enabled: !settings.enabled })}>
            {settings.enabled ? 'Disable new requests' : 'Enable table service'}
          </button>
          <form className="space-y-2" onSubmit={addTable}>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Table label from the QR generator</span>
              <input className={input} value={table} onChange={event => setTable(event.target.value)} maxLength={64} required />
            </label>
            <button className={button} disabled={busy}>Activate table</button>
          </form>
          <ul className="space-y-2">
            {settings.tables.map(label => (
              <li className="flex flex-wrap items-center justify-between gap-2" key={label}>
                <span className="break-all">{label}</span>
                <button className={button} disabled={busy} aria-label={'Deactivate table ' + label}
                  onClick={() => void change('service_set_table', { p_table: label, p_active: false })}>Deactivate</button>
              </li>
            ))}
          </ul>
          <h3 className="font-bold">Staff access</h3>
          <div className="flex flex-wrap gap-2">
            <select className={input + ' max-w-48'} aria-label="Invitation role" value={inviteRole} onChange={event => setInviteRole(event.target.value as 'manager' | 'waiter')}><option value="waiter">Waiter</option><option value="manager">Manager</option></select>
            <button className={button} disabled={busy} onClick={() => void change('service_make_invite', { p_role: inviteRole })}>Create {inviteRole} invitation</button>
          </div>
          {inviteLink && (
            <label className="block space-y-1">
              <span className="text-sm">Share this one-use link with a staff member. It expires in 24 hours.</span>
              <input className={input} value={inviteLink} readOnly onFocus={event => event.target.select()} />
            </label>
          )}
          <ul className="space-y-2">
            {settings.invites.map(invite => (
              <li className="flex flex-wrap items-center justify-between gap-2" key={invite.id}>
                <span>Invitation expires {new Date(invite.expires_at).toLocaleString()}</span>
                <button className={button} disabled={busy}
                  onClick={() => void change('service_revoke_invite', { p_invite: invite.id })}>Cancel invitation</button>
              </li>
            ))}
            {settings.staff.map(member => (
              <li className="flex flex-wrap items-center justify-between gap-2" key={member.id}>
                <span className="min-w-0 break-all">{member.display_name || member.email} <span className="ml-1 rounded-full bg-[#EEF3E9] px-2 py-1 text-xs font-bold capitalize text-[#283618] dark:bg-[#242D26] dark:text-[#EADCB9]">{member.role}</span><span className="ml-2 text-xs text-[#636D64] dark:text-[#9BA69C]">{member.email}</span>{member.role === 'waiter' && member.tables.length > 0 && <span className="ml-2 text-xs text-[#636D64] dark:text-[#9BA69C]">Tables {member.tables.join(', ')}</span>}</span>
                <button className={button} disabled={busy} aria-label={'Remove ' + member.email}
                  onClick={() => void change('service_remove_staff', { p_user: member.id })}>Remove</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
