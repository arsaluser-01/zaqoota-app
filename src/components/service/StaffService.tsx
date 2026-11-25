import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { actions, button, input, statuses, type ServiceRequest, type ServiceRestaurant } from './service';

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
    <main className="mx-auto min-h-screen max-w-2xl space-y-4 px-4 py-5 text-[#1C2520] dark:text-[#F5F2EB]">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Table service</h1>
        <div className="flex flex-wrap gap-2">
          {restaurant?.owner && <a className={button} href="/owner">Owner dashboard</a>}
          <button className={button} onClick={onLogout}>Sign out</button>
        </div>
      </header>
      {invite && <button className={button} disabled={joining} onClick={() => void join()}>Accept staff invitation</button>}
      {notice && <p role="alert">{notice}</p>}
      {!restaurant && !notice && <p role="status">{restaurants ? 'Ask your restaurant owner for a staff invitation.' : 'Loading restaurants…'}</p>}
      {restaurant && (
        <>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">Restaurant</span>
            <select className={input} value={restaurant.id} onChange={event => setSelection(event.target.value)}>
              {restaurants?.map(row => <option className="text-black" key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </label>
          <Queue key={restaurant.id} restaurant={restaurant} userId={userId} />
          {restaurant.owner && <Settings key={restaurant.id} restaurantId={restaurant.id} />}
        </>
      )}
    </main>
  );
}

function Queue({ restaurant, userId }: { restaurant: ServiceRestaurant; userId: string }) {
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null);
  const [connection, setConnection] = useState('Connecting…');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [sound, setSound] = useState(false);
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

  return (
    <section aria-labelledby="service-queue" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="service-queue" className="text-lg font-bold">Service requests</h2>
        <button className={button} aria-pressed={sound} onClick={() => void toggleSound()}>
          {sound ? 'Mute alerts' : 'Enable sound'}
        </button>
      </div>
      <p role="status" className="text-sm">{connection}</p>
      {message && <p role="alert">{message}</p>}
      {requests?.length === 0 && <p>No service requests.</p>}
      {requests?.map(row => (
        <article key={row.id} className="space-y-2 rounded-2xl border border-current/20 p-4">
          <h3 className="break-words font-bold">Table {row.table_key} · {actions[row.kind]}</h3>
          <p className="text-sm">{statuses[row.status]} · Requested <Timestamp value={row.created_at} /></p>
          {row.accepted_at && <p className="text-sm">Accepted <Timestamp value={row.accepted_at} /></p>}
          {row.completed_at && <p className="text-sm">Completed <Timestamp value={row.completed_at} /></p>}
          {(row.status === 'pending' || (row.status === 'accepted' && (restaurant.owner || row.accepted_by === userId))) && (
            <button className={button} disabled={busy !== null} onClick={() => void update(row)}>
              {row.status === 'pending' ? 'Accept' : 'Complete'}
            </button>
          )}
        </article>
      ))}
    </section>
  );
}

function Timestamp({ value }: { value: string }) {
  return <time dateTime={value}>{new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>;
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
  staff: { id: string; email: string }[];
  invites: { id: string; expires_at: string }[];
};

function Settings({ restaurantId }: { restaurantId: string }) {
  const [settings, setSettings] = useState<OwnerSettings | null>(null);
  const [table, setTable] = useState('');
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
    <section className="space-y-3 border-t border-current/20 pt-4" aria-labelledby="service-settings">
      <h2 id="service-settings" className="text-lg font-bold">Manage table service</h2>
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
          <button className={button} disabled={busy} onClick={() => void change('service_make_invite')}>Create staff invitation</button>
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
                <span className="break-all">{member.email}</span>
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
