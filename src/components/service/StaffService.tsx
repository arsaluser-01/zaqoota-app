import { createServiceQueueRefresh } from '../../lib/serviceQueueRefresh';
import MyWaiterRatings from './MyWaiterRatings';
import SharedFloorQueue from './SharedFloorQueue';
import {usePreserveWaiterCardFocus} from './usePreserveWaiterCardFocus';
import AttentionLane from './AttentionLane';
import {acceptsWaiterAction,attentionStyles,laneForRequest,requestLanes,waiterOwnsRequest} from './waiterAttention';
import FloorModeSettings from './FloorModeSettings';
import { forStaffTable, staffRequestStatus } from './staffWorkspace';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Bell, CheckCheck, ClipboardList, Clock3, LayoutGrid, ListTodo, Settings2, Users, UserRoundCog } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { playStaffAlertTone, resumeStaffAlertAudio } from '../../lib/staffAlertSound';
import { classifyStaffQueueAlerts, getStaffNotificationPermission, requestStaffNotificationPermission, sendStaffBrowserAlertTest, showStaffNotification, type StaffNotificationPermission } from '../../lib/staffNotifications';
import { actions, button, countServiceRequestsNeedingAttention, input, isOpenServiceRequest, listenForQueueWake, requestAgeMinutes, serviceRequestUrgency, staffWorkspaceKey, supportedServiceRequests, type ServiceRequest, type ServiceRestaurant } from './service';
import StaffRewardTickets from './StaffRewardTickets';
import { LoyaltyOperator } from '../LoyaltyOperator';
import StaffOrderQueue, { type StaffBillAttention, type StaffOrderFeedHealth } from './StaffOrderQueue';
import type { NewOrderTable } from './staffNewOrders';
import StaffTableOverview from './StaffTableOverview';
import { confirmedActiveSessions, evaluateWaiterRecommendation, isWorkloadCount } from '../../lib/staffWorkloadBalance';

export default function StaffService({ userId, onLogout }: { userId: string; onLogout: () => void }) {
  const params = new URLSearchParams(location.search);
  const [restaurants, setRestaurants] = useState<ServiceRestaurant[] | null>(null);
  const [restaurantLoadFailed, setRestaurantLoadFailed] = useState(false);
  const [loadingRestaurants, setLoadingRestaurants] = useState(false);
  const restaurantLoadSequence = useRef(0);
  const [selection, setSelection] = useState(params.get('restaurant') || '');
  const [invite, setInvite] = useState(() => new URLSearchParams(location.hash.slice(1)).get('invite'));
  const [notice, setNotice] = useState('');
  const [joining, setJoining] = useState(false);
  const restaurant = restaurants?.find(row => row.id === selection) || restaurants?.[0];

  const loadRestaurants = useCallback(async () => {
    const request = ++restaurantLoadSequence.current;
    setLoadingRestaurants(true);
    try {
      const { data, error } = await supabase!.rpc('service_restaurants');
      if (request !== restaurantLoadSequence.current) return;
      if (error || !Array.isArray(data)) setRestaurantLoadFailed(true);
      else {
        setRestaurants(data);
        setRestaurantLoadFailed(false);
      }
    } catch {
      if (request === restaurantLoadSequence.current) setRestaurantLoadFailed(true);
    } finally {
      if (request === restaurantLoadSequence.current) setLoadingRestaurants(false);
    }
  }, []);

  useEffect(() => {
    void loadRestaurants();
    const onOnline = () => { void loadRestaurants(); };
    window.addEventListener('online', onOnline);
    return () => {
      restaurantLoadSequence.current++;
      window.removeEventListener('online', onOnline);
    };
  }, [loadRestaurants]);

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
      <div className={`mx-auto w-full ${restaurant ? 'max-w-[100rem] space-y-2 sm:space-y-5' : 'max-w-5xl space-y-5'}`}>
      {!restaurant && <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="font-heading text-xl font-extrabold">Staff workspace</h1><button className={button} onClick={onLogout}>Sign out</button></div>}
      {restaurant && <header className="rounded-2xl border border-current/15 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-xs font-bold uppercase tracking-widest text-[#636D64] dark:text-[#9BA69C]">{restaurant.role === 'owner' ? 'Owner operations' : restaurant.role === 'manager' ? 'Manager operations' : 'Waiter shift'}</p>
            <h1 className="font-heading text-xl font-extrabold">{restaurant.name}</h1>
          </div>
          {restaurants && restaurants.length > 1 && <label className="min-w-[180px] space-y-1 text-xs font-semibold text-[#636D64] dark:text-[#9BA69C]"><span>Restaurant</span>
            <select className="min-h-[44px] w-full rounded-xl border border-[#E6E2D8] bg-white px-3 text-sm text-[#1C2520] dark:border-white/25 dark:bg-[#1B211C] dark:text-white" value={restaurant.id} onChange={event => setSelection(event.target.value)}>
              {restaurants.map(row => <option className="text-black" key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </label>}
          <div className="flex flex-wrap gap-2">
            {restaurant.owner && <a className={button} href="/owner">Owner dashboard</a>}
            <button type="button" className={button} onClick={onLogout}>Sign out</button>
          </div>
        </div>
      </header>}
      {invite && <button className={button} disabled={joining} onClick={() => void join()}>Accept staff invitation</button>}
      {notice && <p role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm">{notice}</p>}
      {restaurantLoadFailed && <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm">
        <p role="alert">{restaurants ? 'Could not refresh your restaurants. The last confirmed list is still shown.' : 'Could not load your restaurants.'}</p>
        <button type="button" className={button + ' mt-2'} disabled={loadingRestaurants} onClick={() => void loadRestaurants()}>
          {loadingRestaurants ? 'Checking restaurants…' : 'Try again'}
        </button>
      </div>}
      {!restaurant && !notice && !restaurantLoadFailed && <div role="status" className="rounded-3xl border border-[#E6E2D8] bg-white p-6 text-sm dark:border-[#2F3B32] dark:bg-[#1A201B]">{restaurants ? 'Ask your restaurant owner for a staff invitation.' : 'Loading your service workspace…'}</div>}
      {restaurant && (
        <>
          <Queue key={JSON.stringify([userId, staffWorkspaceKey(restaurant)])} restaurant={restaurant} userId={userId} onCoverageChanged={loadRestaurants} onLogout={onLogout} />
        </>
      )}
      </div>
    </main>
  );
}

type ManagerData = { tables: string[]; escalation?: { reminder_minutes: number; manager_minutes: number; critical_minutes: number }; staff: { id: string; email: string; display_name: string | null; role: 'waiter'; tables: string[]; coverage_tables?: string[]; open_requests: number; availability?: 'available' | 'break' | 'off_shift'; active_sessions?: number; overdue_requests?: number; completed_recent?: number }[] };

function StaffIdentity({ restaurant, onSaved }: { restaurant: ServiceRestaurant; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(restaurant.display_name ?? '');
  const [editing, setEditing] = useState(!restaurant.display_name);
  const [confirmedName, setConfirmedName] = useState(restaurant.display_name ?? '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setName(restaurant.display_name ?? ''); setConfirmedName(restaurant.display_name ?? ''); setEditing(!restaurant.display_name); }, [restaurant.display_name]);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      const { data, error } = await supabase!.rpc('service_set_display_name', { p_restaurant: restaurant.id, p_name: name.trim() });
      if (error || typeof data !== 'string' || !data.trim()) {
        setMessage('Could not confirm your staff name. Your edit was kept.');
        return;
      }
      setConfirmedName(data);
      setName(data);
      setEditing(false);
      void onSaved();
    } catch {
      setMessage('Could not confirm your staff name. Your edit was kept.');
    } finally { setBusy(false); }
  }
  return <section className="rounded-2xl border border-[#E6E2D8] bg-white px-4 py-3 dark:border-[#2F3B32] dark:bg-[#1A201B]">
    {editing ? <form className="flex flex-wrap items-end gap-2" onSubmit={save}>
      <label className="min-w-[180px] flex-1 space-y-1"><span className="text-xs font-semibold">Your name shown to the team</span>
        <input className={input} value={name} onChange={event => setName(event.target.value)} maxLength={60} required placeholder="e.g. Ahmed" /></label>
      <button className={button} disabled={busy}>{busy ? 'Saving…' : 'Save name'}</button>
      {confirmedName && <button type="button" className={button} disabled={busy} onClick={() => { setName(confirmedName); setEditing(false); }}>Cancel</button>}
    </form> : <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm">Signed in as <strong>{confirmedName}</strong></p><button className={button} onClick={() => setEditing(true)}>Edit name</button></div>}
    {message && <p role="alert" className="mt-2 text-sm">{message}</p>}
  </section>;
}

function Queue({ restaurant, userId, onCoverageChanged, onLogout }: { restaurant: ServiceRestaurant; userId: string; onCoverageChanged: () => Promise<void>; onLogout:()=>void }) {
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null);
  const [queueConnection, setQueueConnection] = useState<{ health: 'loading' | 'ready' | 'retrying' | 'denied'; realtime: boolean }>({ health: 'loading', realtime: false });
  const connection = queueConnection.health === 'loading' ? 'Connecting…' : queueConnection.health === 'denied' ? 'Restaurant access unavailable' : queueConnection.health === 'retrying' ? 'Reconnecting…' : queueConnection.realtime ? 'Realtime subscribed · polling fallback 15s active / 60s background' : 'Polling · 15s active / 60s background';
  const [message, setMessage] = useState('');
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [sound, setSound] = useState(false);
  const [soundHealth, setSoundHealth] = useState<'off' | 'starting' | 'ready' | 'paused' | 'resumed' | 'failed'>('off');
  const [soundTest, setSoundTest] = useState('');
  const soundIntent = useRef(false);
  const soundRun = useRef(0);
  const [notificationPermission, setNotificationPermission] = useState<StaffNotificationPermission>(getStaffNotificationPermission);
  const [browserAlertTest, setBrowserAlertTest] = useState('');
  const [browserAlertResult, setBrowserAlertResult] = useState<'untested' | 'requested' | 'failed'>('untested');
  const [managerData, setManagerData] = useState<ManagerData | null>(null);
  const managerRead = useRef(0);
  const [dispatchTargets, setDispatchTargets] = useState<Record<string, string>>({});
  const [{ view, table: selectedTable }, setWorkspace] = useState<{ view: WorkspaceView; table: string }>({ view: 'tables', table: '' });
  const [newOrderTables, setNewOrderTables] = useState<NewOrderTable[]>([]);
  const [billAttention, setBillAttention] = useState<StaffBillAttention[]>([]);
  const [orderFeedHealth, setOrderFeedHealth] = useState<StaffOrderFeedHealth>('loading');
  const [orderFeedRetry, setOrderFeedRetry] = useState(0);
  const [detailTable, setDetailTable] = useState('');
  const ordersFocus = useRef<HTMLDivElement>(null);
  const navigateWorkspace = (nextView: WorkspaceView, table = '') => setWorkspace({ view: nextView, table });
  const profileHeading=useRef<HTMLHeadingElement|null>(null);
  useEffect(()=>{if(view==='profile')profileHeading.current?.focus();},[view]);

  const audio = useRef<AudioContext | null>(null);
  const [coverageRevision,setCoverageRevision]=useState(0);
  const refresh = useRef<() => void>(() => {});
  const {root:requestRoot,remember:rememberRequest}=usePreserveWaiterCardFocus<HTMLDivElement>();

  useEffect(() => {
    let active = true;
    let knownUrgency: Map<string, string> | undefined;
    let live = false;
    let queueHealth: 'loading' | 'ready' | 'retrying' | 'denied' = 'loading';
    const client = supabase!;
    const showConnection = () => setQueueConnection(previous =>
      previous.health === queueHealth && previous.realtime === live ? previous : { health: queueHealth, realtime: live });
    const markRetrying = () => {
      if (queueHealth !== 'denied') queueHealth = 'retrying';
      showConnection();
    };
    const queue = createServiceQueueRefresh({
      canRead: allowHidden => navigator.onLine !== false && (allowHidden || !document.hidden),
      read: async signal => await client.rpc('service_queue', { p_restaurant: restaurant.id }).abortSignal(signal),
      onFailure: markRetrying,
      apply: ({ data, error }) => {
        if (error?.code === '42501') {
          knownUrgency = undefined;
          setRequests(null);
          queueHealth = 'denied';
          showConnection();
          return true; // Do not fast-retry an access denial.
        }
        if (error || !Array.isArray(data)) return false;
        const rows = supportedServiceRequests(data);
        const activeRows = rows.filter(isOpenServiceRequest);
        const urgency = new Map(activeRows.map(row => [row.id, serviceRequestUrgency(row)]));
        const { newRequests, escalatedRequests } = classifyStaffQueueAlerts(activeRows, knownUrgency, urgency);
        if ((newRequests.length || escalatedRequests.length) && soundIntent.current && audio.current) {
          const context = audio.current;
          const currentRun = soundRun.current;
          void playStaffAlertTone(context).then(result => {
            if (active && soundIntent.current && currentRun === soundRun.current && context === audio.current) {
              setSoundHealth(result === 'rendered' ? 'ready' : result);
            }
          });
        }
        const alertAttempts: boolean[] = [];
        const notifyBrowser = (title: string, body: string, tag: string) => {
          const permission = getStaffNotificationPermission();
          setNotificationPermission(permission);
          if (permission === 'granted') alertAttempts.push(showStaffNotification(title, body, tag));
        };
        const [freshRequest] = newRequests;
        if (newRequests.length > 1) notifyBrowser(
          'New customer requests', `${newRequests.length} new requests. Open the service queue.`, `service-request-batch-${restaurant.id}`,
        );
        else if (freshRequest) notifyBrowser('New customer request', `${actions[freshRequest.kind]} · Table ${freshRequest.table_key}`, `service-request-${freshRequest.id}`);
        const [escalatedRequest] = escalatedRequests;
        if (escalatedRequests.length > 1) notifyBrowser(
          'Service requests need attention', `${escalatedRequests.length} requests became more urgent. Open the service queue.`, `service-escalation-batch-${restaurant.id}`,
        );
        else if (escalatedRequest) notifyBrowser('Service request needs attention', `Table ${escalatedRequest.table_key} · ${urgency.get(escalatedRequest.id)}`, `service-escalation-${escalatedRequest.id}`);
        if (alertAttempts.length) {
          setBrowserAlertResult(alertAttempts.every(Boolean) ? 'requested' : 'failed');
        }
        knownUrgency = urgency;
        rememberRequest();
        setRequests(rows);
        queueHealth = 'ready';
        showConnection();
        return true;
      },
    });
    const load = queue.refresh;
    const onOffline = markRetrying;
    window.addEventListener('offline', onOffline);
    if (navigator.onLine === false) onOffline();
    refresh.current = () => { void load(); };
    const channel = client.channel('table-service:' + restaurant.id, { config: { private: true } })
      .on('broadcast', { event: 'queue_changed' }, refresh.current)
      .subscribe(status => {
        if (!active) return;
        live = status === 'SUBSCRIBED';
        showConnection();
        if (live) void load();
      });
    void load();
    let hiddenChecks = 0;
    const timer = window.setInterval(() => {
      if (!document.hidden) { hiddenChecks = 0; void load(); }
      else if (++hiddenChecks >= 4) { hiddenChecks = 0; void load(true); }
    }, 15000);
    const stopWakeListener = listenForQueueWake(window, document, () => { void load(); });
    return () => {
      active = false;
      queue.stop();
      window.removeEventListener('offline', onOffline);
      refresh.current = () => {};
      void client.removeChannel(channel);
      window.clearInterval(timer);
      stopWakeListener();
      soundIntent.current = false;
      soundRun.current++;
      if (audio.current) {
        audio.current.onstatechange = null;
        void audio.current.close().catch(() => {});
      }
      audio.current = null;
    };
  }, [restaurant.id]);

  const loadManagerData = useCallback(async () => {
    if (restaurant.role === 'waiter') return;
    const request = ++managerRead.current;
    try {
      let { data, error } = await supabase!.rpc('foodlantern_manager_floor_roster', { p_restaurant: restaurant.id });
      if (error?.code==='PGRST202') ({data,error}=await supabase!.rpc('service_manager_settings',{p_restaurant:restaurant.id}));
      if (request === managerRead.current && !error && Array.isArray(data?.tables) && Array.isArray(data?.staff)) {
        setManagerData(data);
      }
    } catch { /* Preserve the last confirmed manager settings until another refresh. */ }
  }, [restaurant.id, restaurant.role]);
  useEffect(() => {
    void loadManagerData();
    return () => { managerRead.current++; };
  }, [loadManagerData]);
  useEffect(() => {
    if (restaurant.role === 'waiter') return;
    const timer = window.setInterval(() => { void loadManagerData(); }, 30000);
    return () => window.clearInterval(timer);
  }, [loadManagerData, restaurant.role]);

  async function enableOrTestSound() {
    const run = ++soundRun.current;
    soundIntent.current = true;
    setSound(true);
    setSoundHealth('starting');
    setSoundTest('');
    try {
      const context = audio.current?.state !== 'closed' && audio.current ? audio.current : new AudioContext();
      audio.current = context;
      context.onstatechange = () => {
        if (audio.current !== context || !soundIntent.current) return;
        if (context.state !== 'running') setSoundHealth('paused');
        else setSoundHealth(previous => previous === 'paused' ? 'resumed' : previous);
      };
      const resumed = await resumeStaffAlertAudio(context);
      if (run !== soundRun.current || !soundIntent.current) return;
      const result = resumed ? await playStaffAlertTone(context) : 'paused';
      if (run !== soundRun.current || !soundIntent.current) return;
      setSoundHealth(result === 'rendered' ? 'ready' : result);
      setSoundTest(result === 'rendered'
        ? 'Last test: the audio graph finished the tone. Confirm you heard it; speaker volume and device mute are not detectable.'
        : result === 'paused'
          ? 'The browser paused audio before the test finished. Keep this page open and tap Test sound again.'
          : 'The test tone did not complete. Keep the request list open and try again.');
    } catch {
      if (run !== soundRun.current) return;
      setSoundHealth('failed');
      setSoundTest('Could not start sound on this device. The request list still updates.');
    }
  }

  function muteSound() {
    soundRun.current++;
    soundIntent.current = false;
    setSound(false);
    setSoundHealth('off');
    setSoundTest('');
    const context = audio.current;
    if (context && context.state !== 'closed') void context.suspend().catch(() => {});
  }

  async function enableBrowserAlerts() {
    setBrowserAlertTest('');
    const permission = await requestStaffNotificationPermission();
    setNotificationPermission(permission);
    if (permission === 'granted') setBrowserAlertResult('untested');
    if (permission === 'denied') setMessage('Browser alerts are blocked in this browser. You can change them in the site’s browser settings.');
    else if (permission === 'unsupported') setMessage('Browser notifications are unavailable here; the in-app request list remains available.');
  }

  function testBrowserAlert() {
    const check = sendStaffBrowserAlertTest();
    setNotificationPermission(check.permission);
    setBrowserAlertTest(check.result === 'requested'
      ? 'Test requested. Check this device for a test notification; acceptance does not confirm it was displayed.'
      : check.result === 'failed'
        ? 'This browser could not create a test notification. Keep the request list open.'
        : 'Browser alerts are not currently allowed on this device.');
  }

  async function update(row: ServiceRequest) {
    setBusyIds(current => new Set(current).add(row.id));
    setMessage('');
    try {
      const { data, error } = await supabase!.rpc('service_transition', {
        p_restaurant: restaurant.id, p_request: row.id, p_complete: row.status === 'accepted',
      });
      if (error || !data) setMessage('Could not update this request. Check its latest status.');
    } catch {
      setMessage('Could not confirm this update. Check the refreshed status before retrying.');
    } finally { refresh.current(); setBusyIds(current => { const next = new Set(current); next.delete(row.id); return next; }); }
  }

  async function escalate(row: ServiceRequest) {
    setBusyIds(current => new Set(current).add(row.id)); setMessage('');
    try {
      const { data, error } = await supabase!.rpc('service_escalate_request', { p_restaurant: restaurant.id, p_request: row.id });
      if (error || !data) setMessage('Could not escalate this request. Refresh and try again.');
    } catch {
      setMessage('Could not confirm the escalation. Check the refreshed status before retrying.');
    } finally { refresh.current(); setBusyIds(current => { const next = new Set(current); next.delete(row.id); return next; }); }
  }

  async function dispatch(row: ServiceRequest) {
    const target = dispatchTargets[row.id];
    if (!target) { setMessage('Choose a waiter who is assigned to this table.'); return; }
    setBusyIds(current => new Set(current).add(row.id)); setMessage('');
    try {
      const { data, error } = await supabase!.rpc('service_dispatch_request', {
        p_restaurant: restaurant.id, p_request: row.id, p_user: target,
      });
      if (error || !data) setMessage('Could not dispatch this request. Refresh and check the table assignment.');
      void loadManagerData();
    } catch {
      setMessage('Could not confirm dispatch. Check the refreshed request before retrying.');
    } finally { refresh.current(); setBusyIds(current => { const next = new Set(current); next.delete(row.id); return next; }); }
  }

  const rows = requests ?? [];
  const selectedTableAvailable = !selectedTable || restaurant.tables.includes(selectedTable);
  const isWaiter = restaurant.role === 'waiter';
  const [overviewMode, setOverviewMode] = useState<'board' | 'tables'>('board');
  const [overviewTable, setOverviewTable] = useState('');
  const boardTable = restaurant.tables.includes(overviewTable) ? overviewTable : '';
  const showOrders = selectedTableAvailable && view === 'orders';
  const visibleOrderTables = orderFeedHealth === 'ready' ? newOrderTables.filter(row => restaurant.tables.includes(row.table)) : [];
  const visibleBillTables = orderFeedHealth === 'ready' ? billAttention.filter(row => restaurant.tables.includes(row.table)) : [];
  const newOrderCount = visibleOrderTables.reduce((total, table) => total + table.count, 0);
  const orderAlerts = visibleOrderTables.filter(row => !selectedTable || row.table === selectedTable);
  const billAlerts = visibleBillTables.filter(row => !selectedTable || row.table === selectedTable);
  function openTableFromAlert(table: string) {
    setDetailTable(table);
    setOverviewMode('tables');
    navigateWorkspace('tables');
  }
  const visibleRequests = selectedTableAvailable ? forStaffTable(rows, selectedTable) : [];
  const pendingCount = visibleRequests.filter(row => row.status === 'pending').length;
  const activeCount = visibleRequests.filter(row => row.status === 'accepted' && (!isWaiter || waiterOwnsRequest(row,userId))).length;
  const doneCount = visibleRequests.filter(row => row.status === 'completed').length;
  const attentionCount = countServiceRequestsNeedingAttention(rows);

  const openRequests = visibleRequests.filter(isOpenServiceRequest);
  const closedRequests = visibleRequests.filter(row => !isOpenServiceRequest(row));
  const scopedControls = selectedTable && <nav aria-label={`Table ${selectedTable} navigation`} className="flex flex-wrap gap-2">
    <button type="button" className={button} onClick={() => navigateWorkspace('tables')}>Back to table overview</button>
    <button type="button" className={button} onClick={() => navigateWorkspace(view)}>{view === 'orders' ? 'View all table orders' : 'View all service requests'}</button>
    {selectedTableAvailable && <button type="button" className={button} onClick={() => navigateWorkspace(view === 'orders' ? 'requests' : 'orders', selectedTable)}>{view === 'orders' ? 'Table service requests' : 'Table orders'}</button>}
  </nav>;
  const supervisorTableFilter = !isWaiter && (view === 'requests' || view === 'orders') &&
    <div aria-label="Table filter and navigation" role="group" className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 max-w-full space-y-1 text-xs font-semibold">
        <span>Table</span>
        <select className={input + ' block max-w-full'} value={selectedTable} onChange={event => navigateWorkspace(view, event.target.value)}>
          <option value="">All tables</option>
          {selectedTable && !selectedTableAvailable && <option value={selectedTable} disabled>Table {selectedTable} (unavailable)</option>}
          {restaurant.tables.map(table => <option key={table} value={table}>Table {table}</option>)}
        </select>
      </label>
      {selectedTable && selectedTableAvailable && <button type="button" className={button}
        onClick={() => navigateWorkspace(view === 'orders' ? 'requests' : 'orders', selectedTable)}>
        {view === 'orders' ? 'Table service requests' : 'Table orders'}
      </button>}
    </div>;
  const renderRequest = (row: ServiceRequest) => (
            <article id={'request-' + row.id} key={row.id} data-waiter-card={row.id} tabIndex={-1} className="space-y-3 rounded-2xl border border-[#E6E2D8] p-4 dark:border-[#2F3B32] lg:flex lg:items-center lg:justify-between lg:gap-4">
              <div className="min-w-0"><p className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#636D64] dark:text-[#9BA69C]">Table {row.table_key} · {staffRequestStatus[row.status]}{isOpenServiceRequest(row) && serviceRequestUrgency(row) !== 'normal' && <span className={`rounded-full px-2 py-1 ${serviceRequestUrgency(row) === 'reminder' ? 'bg-amber-100 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100' : 'bg-rose-100 text-rose-950 dark:bg-rose-950/40 dark:text-rose-100'}`}>{serviceRequestUrgency(row) === 'critical' ? 'Critical' : serviceRequestUrgency(row) === 'overdue' ? 'Overdue' : 'Reminder'}</span>}</p>
                <h3 className="mt-1 break-words font-heading text-lg font-extrabold">{actions[row.kind]}</h3>
                <p className="mt-1 text-sm text-[#636D64] dark:text-[#9BA69C]">{row.status === 'pending' && `Waiting ${requestAgeMinutes(row.created_at)} min · `}Requested <Timestamp value={row.created_at} />{row.accepted_at && <> · Accepted <Timestamp value={row.accepted_at} /></>}{row.accepted_by && <> by {row.accepted_by === userId ? 'you' : managerData?.staff.find(member => member.id === row.accepted_by)?.display_name || managerData?.staff.find(member => member.id === row.accepted_by)?.email || 'team member'}</>}{row.completed_at && <> · Completed <Timestamp value={row.completed_at} /></>}{row.completed_by && <> by {row.completed_by === userId ? 'you' : managerData?.staff.find(member => member.id === row.completed_by)?.display_name || managerData?.staff.find(member => member.id === row.completed_by)?.email || 'team member'}</>}</p>
                {row.escalated_at && <p className="mt-1 text-sm font-semibold text-amber-700 dark:text-amber-300">Escalated to manager</p>}
                {row.assigned_to && <p className="mt-1 text-sm">Dispatched to {row.assigned_to === userId ? 'you' : managerData?.staff.find(member => member.id === row.assigned_to)?.display_name || managerData?.staff.find(member => member.id === row.assigned_to)?.email || 'assigned waiter'}</p>}</div>
              {(restaurant.role === 'waiter' ? acceptsWaiterAction(row,userId) : isOpenServiceRequest(row)) && (
                <button className={`${button} min-w-[124px] bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]`} disabled={busyIds.has(row.id)} onClick={() => void update(row)}>
                  {busyIds.has(row.id) ? 'Saving…' : row.status === 'pending' ? 'Accept request' : 'Mark completed'}
                </button>
              )}
              {restaurant.role === 'waiter' && isOpenServiceRequest(row) && !row.escalated_at && <button className={button} disabled={busyIds.has(row.id)} onClick={() => void escalate(row)}>Escalate to manager</button>}
              {restaurant.role !== 'waiter' && isOpenServiceRequest(row) && <div className="flex flex-wrap gap-2">
                <select className={input + ' min-w-[150px] max-w-full'} aria-label={'Dispatch table ' + row.table_key + ' request'} value={dispatchTargets[row.id] ?? ''}
                  onChange={event => setDispatchTargets(current => ({ ...current, [row.id]: event.target.value }))}>
                  <option value="">Choose waiter</option>{managerData?.staff.filter(member => (member.coverage_tables ?? member.tables).includes(row.table_key) && member.availability === 'available').map(member => <option key={member.id} value={member.id}>{member.display_name || member.email}</option>)}
                </select>
                <button className={button} disabled={busyIds.has(row.id) || !managerData?.staff.some(member => (member.coverage_tables ?? member.tables).includes(row.table_key) && member.availability === 'available')} onClick={() => void dispatch(row)}>Dispatch / reassign</button>
              </div>}
            </article>
  );
  const alertPreferences=(<details className="w-full min-w-0 rounded-xl border border-current/20 p-2">
          <summary className="cursor-pointer px-1 py-1 text-sm font-semibold">Alert settings</summary>
          <div className="mt-2 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${button} ${sound ? 'border-[#C5A059] bg-[#EEF3E9] dark:bg-[#242D26]' : ''}`} aria-pressed={sound} onClick={sound ? muteSound : () => void enableOrTestSound()}>
              {sound ? 'Mute sound' : 'Enable sound'}
            </button>
            {sound && <button type="button" className={button} disabled={soundHealth === 'starting'} onClick={() => void enableOrTestSound()}>Test sound</button>}
            {notificationPermission === 'default' && <button className={button} onClick={() => void enableBrowserAlerts()}>Enable browser alerts</button>}
            {notificationPermission === 'granted' && <button type="button" className={button} onClick={testBrowserAlert}>Test browser alert</button>}
            {notificationPermission === 'granted' && <span role="status" className="self-center text-xs font-semibold text-[#636D64] dark:text-[#9BA69C]">
              {browserAlertResult === 'failed' ? 'Browser could not open an alert' : 'Browser alerts allowed'}
            </span>}
            {notificationPermission === 'denied' && <span className="self-center text-xs text-[#636D64] dark:text-[#9BA69C]">Browser alerts blocked</span>}
            {notificationPermission === 'unsupported' && <span className="self-center text-xs text-[#636D64] dark:text-[#9BA69C]">In-app alerts only</span>}
          </div>
          {sound && <p role="status" className="w-full text-xs text-[#636D64] dark:text-[#9BA69C]">
            {soundHealth === 'starting' ? 'Testing foreground sound…' : soundHealth === 'ready' ? 'Foreground sound ready.' :
              soundHealth === 'paused' ? 'Sound paused or blocked by the browser. Tap Test sound to retry.' :
              soundHealth === 'resumed' ? 'Audio resumed. Tap Test sound to verify.' :
              soundHealth === 'failed' ? 'Could not verify sound. Check the queue and test again.' : ''}
          </p>}
          {soundTest && <p role="status" className="w-full text-xs text-[#636D64] dark:text-[#9BA69C]">{soundTest}</p>}
          <p className="w-full text-xs text-[#636D64] dark:text-[#9BA69C]">Keep this workspace open for sound. Background or locked-screen delivery is not guaranteed.</p>
          {browserAlertTest && <p role="status" className="w-full text-xs text-[#636D64] dark:text-[#9BA69C]">{browserAlertTest}</p>}
          {notificationPermission === 'granted' && <p className="w-full text-xs text-[#636D64] dark:text-[#9BA69C]">
            {browserAlertResult === 'failed' ? 'Keep the request list open; this browser could not create the last alert. ' :
              browserAlertResult === 'requested' ? 'The browser accepted the last alert request, but delivery is not confirmed. ' :
              'Permission is granted; no live alert has been attempted on this page. '}
            Browser alerts need this page open. The test is silent and does not verify locked-screen delivery.
          </p>}
          </div>
          </details>);
  return (
    <section aria-labelledby="service-queue" className="space-y-4 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0">
      {view !== 'profile' && (isWaiter || view === 'requests') &&
        <div aria-label="Service requests at a glance" className={`grid-cols-3 gap-1.5 sm:gap-3 ${view === 'requests' ? 'grid' : 'hidden sm:grid'}`}>
          {([{ title:'Waiting',count:pendingCount,tone:'new' },{ title:isWaiter ? 'In hand' : 'In progress',count:activeCount,tone:'active' },{ title:'Done',count:doneCount,tone:'quiet' }] as const).map(stat=>
            <div key={stat.title} className={'min-w-0 rounded-xl border px-2 py-2 sm:px-4 '+attentionStyles[stat.tone].surface}>
              <p className="text-xs font-semibold">{stat.title}</p>
              <strong className="block text-xl tabular-nums">{requests === null ? '…' : stat.count}</strong>
            </div>)}
        </div>}
      <div className="grid gap-3 lg:grid-cols-[11rem_minmax(0,1fr)]">
        <WorkspaceNavigation role={restaurant.role} view={view} pendingCount={attentionCount + newOrderCount + visibleBillTables.length} newOrderCount={newOrderCount} onChange={navigateWorkspace} />
      <div className="min-w-0 overflow-hidden rounded-3xl border border-[#E6E2D8] bg-white shadow-sm dark:border-[#2F3B32] dark:bg-[#1A201B]">
        <div className={`flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2D8] px-4 dark:border-[#2F3B32] sm:px-6 sm:py-4 ${restaurant.role === 'waiter' ? 'py-2' : 'py-4'}`}>
          <div className={restaurant.role === 'waiter' ? 'min-w-0 flex-1 sm:flex-none' : undefined}><h2 id="service-queue" className="font-heading text-lg font-extrabold">{staffWorkspaceTitle(view)}</h2>
            <p role="status" className="mt-1 text-xs text-[#636D64] dark:text-[#9BA69C]">{restaurant.role === 'waiter' && connection.startsWith('Realtime subscribed') ? <><span className="sm:hidden">Service requests live</span><span className="hidden sm:inline">Service requests: {connection}</span></> : `Service requests: ${connection}`}</p>
            {queueConnection.health === 'retrying' && <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-amber-800 dark:text-amber-200">
              <span>{requests ? 'Showing the last confirmed requests. New requests may not be visible yet.' : 'Waiting for the first confirmed list.'}</span>
              <button type="button" className={button} onClick={() => refresh.current()}>Retry requests</button>
            </div>}</div>
          {restaurant.role==='waiter'
            ? <button type="button" className={button+' inline-flex shrink-0 items-center gap-2'} aria-pressed={view==='profile'}
              onClick={()=>navigateWorkspace(view==='profile'?'tables':'profile')}><UserRoundCog size={16} aria-hidden="true" />
              {view==='profile'?'Back to floor':'Profile'}</button>
            : null}
        </div>
        {message && <p role="alert" className="m-4 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">{message}</p>}

        {restaurant.role === 'waiter' && (view==='requests'||view==='tables'||view==='orders') &&
          <div className="px-4 empty:hidden sm:px-6">
            <SharedFloorQueue restaurant={restaurant.id} tableScope={selectedTable}
              onClaimed={()=>{setCoverageRevision(x=>x+1);refresh.current();void onCoverageChanged();}}/>
          </div>}
        {!selectedTableAvailable ? <div className="space-y-3 p-4 sm:p-6">{isWaiter ? scopedControls : supervisorTableFilter}<p role="status">Table {selectedTable} is no longer available in this workspace.</p></div>
          : view === 'requests' ? <div ref={requestRoot} className="space-y-3 p-4 sm:p-6">
          {isWaiter ? scopedControls : supervisorTableFilter}
          <StaffOrderFeedStatus health={orderFeedHealth} onRetry={() => { setOrderFeedHealth('loading'); setOrderFeedRetry(attempt => attempt + 1); }} />
          {(orderAlerts.length > 0 || billAlerts.length > 0) && <section aria-label="Order and checkout alerts" className="space-y-3">
            <h3 className="font-heading font-extrabold">Orders and checkout</h3>
            <div className="grid min-w-0 gap-2 sm:grid-cols-2">
              {billAlerts.map(({ table, status }) => <button type="button" key={`bill-${table}`}
                className="min-h-11 min-w-0 rounded-xl border border-sky-300 bg-sky-50 p-3 text-start text-sky-950 [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100"
                onClick={() => openTableFromAlert(table)}>
                <span className="block text-xs font-semibold">Table {table} · Checkout</span>
                <span className="font-extrabold">{status === 'needs_review' ? 'Bill needs review' : 'Bill requested'}</span>
              </button>)}
              {orderAlerts.map(({ table, count }) => <button type="button" key={`order-${table}`}
                className="min-h-11 min-w-0 rounded-xl border border-amber-300 bg-amber-50 p-3 text-start text-amber-950 [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
                onClick={() => openTableFromAlert(table)}>
                <span className="block text-xs font-semibold">Table {table} · New orders</span>
                <span className="font-extrabold">{count} {count === 1 ? 'order' : 'orders'} to confirm</span>
              </button>)}
            </div>
          </section>}
          <h2 data-work-focus-anchor tabIndex={-1} className="font-heading text-lg font-extrabold">{selectedTable ? `Table ${selectedTable} service requests` : 'All service requests'}</h2>
          {requests === null && queueConnection.health === 'loading' && <p role="status" className="text-sm">Loading requests…</p>}
          {requests && queueConnection.health === 'ready' && openRequests.length === 0 && <div className="rounded-2xl bg-[#F3EFEA] p-5 dark:bg-[#242D26]"><p className="font-bold">{selectedTable ? 'No open requests for this table.' : 'No open service requests.'}</p><p className="mt-1 text-sm text-[#636D64] dark:text-[#9BA69C]">New requests from the table QR will appear here.</p></div>}
          {openRequests.length > 0 && <section aria-label="Open service requests" className="space-y-3">
            {requestLanes.map(lane=>{
              const entries=openRequests.filter(row=>laneForRequest(row)===lane.id);
              return entries.length>0 && <AttentionLane key={lane.id} title={lane.title} description={lane.description} tone={lane.tone} count={entries.length}>{entries.map(renderRequest)}</AttentionLane>;
            })}
          </section>}
          {closedRequests.length > 0 && <details className="space-y-3 rounded-2xl border border-current/15 p-3"><summary className="cursor-pointer font-bold">Recent closed requests ({closedRequests.length})</summary>{closedRequests.map(renderRequest)}</details>}
        </div> : view === 'orders' ? null : view === 'tables' ? <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-6">
            <div role="group" aria-label="Live Tickets display" className="flex flex-wrap gap-2">
              <button type="button" className={button + ' staff-ticket-option'} aria-pressed={overviewMode === 'board'} onClick={() => setOverviewMode('board')}>Ticket board</button>
              <button type="button" className={button + ' staff-ticket-option'} aria-pressed={overviewMode === 'tables'} onClick={() => setOverviewMode('tables')}>Table-wise</button>
            </div>
            {overviewMode === 'board' && <select className={input} aria-label="Filter tickets by table" value={boardTable} onChange={event => setOverviewTable(event.target.value)}>
              <option value="">All tables</option>
              {restaurant.tables.map(table => <option key={table} value={table}>Table {table}</option>)}
            </select>}
          </div>
          : view === 'team' && restaurant.role !== 'waiter' ? <div className="space-y-4 p-4 sm:p-6">
            {restaurant.role === 'manager' && <StaffIdentity key={'identity-' + restaurant.id} restaurant={restaurant} onSaved={onCoverageChanged} />}
            <ManagerOperations key={'manager-' + restaurant.id} restaurantId={restaurant.id} /></div>
          : view === 'settings' ? <div className="space-y-4 p-4 sm:p-6">{alertPreferences}{restaurant.owner && <Settings key={'owner-' + restaurant.id} restaurantId={restaurant.id} />}</div>
          : view === 'shift' && restaurant.role === 'waiter' ? <div className="space-y-4 p-4 sm:p-6"><ShiftSummary requests={rows} userId={userId} restaurant={restaurant} onCoverageChanged={onCoverageChanged} /></div>
          : view === 'profile' && restaurant.role === 'waiter' ? <section aria-labelledby="waiter-profile-heading" className="space-y-4 p-4 sm:p-6">
            <div><h3 id="waiter-profile-heading" className="font-heading text-lg font-extrabold" tabIndex={-1} ref={profileHeading}>Account and ratings</h3>
              <p className="text-sm">Manage your display name and view your ratings for {restaurant.name}.</p></div>
            <StaffIdentity key={'profile-' + restaurant.id} restaurant={restaurant} onSaved={onCoverageChanged} />
            <MyWaiterRatings key={restaurant.id} restaurant={restaurant.id} />
            <button type="button" className={button} onClick={onLogout}>Sign out</button>
          </section>
          : <div className="p-4 sm:p-6"><LoyaltyOperator restaurant={restaurant.id} onOpenOrders={() => { setOverviewMode('tables'); setDetailTable(''); navigateWorkspace('tables'); }} /></div>}
        <div ref={ordersFocus} tabIndex={showOrders || view === 'tables' ? -1 : undefined} aria-label={showOrders ? 'Order builder' : view === 'tables' ? 'Live Tickets content' : undefined} role={showOrders || view === 'tables' ? 'region' : undefined} hidden={!showOrders && view !== 'tables'} className="space-y-3 p-4 sm:p-6">
          {showOrders && (isWaiter ? scopedControls : supervisorTableFilter)}
          {view === 'tables' && <StaffRewardTickets key={restaurant.id + ':' + restaurant.role} restaurant={restaurant.id}
            table={overviewMode === 'board' ? boardTable : detailTable} canCancel={!isWaiter} />}
          <StaffOrderQueue restaurant={restaurant.id} role={restaurant.role} tableScope={showOrders ? selectedTable : ''} coverageRevision={coverageRevision} showQueue={showOrders}
            overview={view === 'tables' ? {
              mode: overviewMode, tables: restaurant.tables, table: overviewMode === 'board' ? boardTable : '',
              renderTables: (data, label, renderTickets) => <StaffTableOverview restaurant={restaurant} requests={rows}
                data={data} connectionLabel={label} renderTickets={renderTickets} selected={detailTable} onSelect={setDetailTable}
                onAlerts={table => navigateWorkspace('requests', table)} onOrders={table => navigateWorkspace('orders', table)} />,
            } : undefined} onNewOrders={setNewOrderTables} onBillAttention={setBillAttention} onFeedHealth={setOrderFeedHealth} feedRetry={orderFeedRetry} />
        </div>
      </div>
      </div>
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

type WorkspaceView = 'requests' | 'orders' | 'tables' | 'loyalty' | 'team' | 'settings' | 'shift' | 'profile';

export function staffWorkspaceTitle(view: WorkspaceView) {
  return { tables: 'Live Tickets', requests: 'Alerts', orders: 'Orders', team: 'Team', shift: 'My shift', loyalty: 'Loyalty', settings: 'Settings', profile: 'Waiter profile' }[view];
}

export function StaffOrderFeedStatus({ health, onRetry }: { health: StaffOrderFeedHealth; onRetry: () => void }) {
  if (health === 'ready') return null;
  return <section aria-label="Orders and checkout availability" className="space-y-2 rounded-xl border border-current/20 p-3">
    <p role="status" className="text-sm">{health === 'loading' ? 'Checking new orders and bill requests…' :
      health === 'denied' ? 'Order and checkout alerts are unavailable: restaurant access could not be confirmed.' :
      'Order and checkout alerts could not refresh. New orders or bill requests may be waiting.'}</p>
    {health === 'retrying' && <button className={button} type="button" onClick={onRetry}>Retry order and checkout alerts</button>}
  </section>;
}

export function WorkspaceNavigation({ role, view, pendingCount, newOrderCount = 0, onChange }: { role: ServiceRestaurant['role']; owner?: boolean; view: WorkspaceView; pendingCount: number; newOrderCount?: number; onChange: (view: WorkspaceView) => void }) {
  const items: { key: WorkspaceView; label: string; icon: ReactNode; badge?: number }[] = [
    { key: 'tables', label: 'Live Tickets', icon: <LayoutGrid size={16} />, badge: newOrderCount },
    { key: 'requests', label: 'Alerts', icon: <Bell size={16} />, badge: pendingCount },
    { key: 'orders', label: 'Orders', icon: <ClipboardList size={16} /> },
    ...(role === 'waiter' ? [{ key: 'shift' as const, label: 'My shift', icon: <Clock3 size={16} /> }] : [{ key: 'team' as const, label: 'Team', icon: <Users size={16} /> }]),
    { key: 'loyalty', label: 'Loyalty', icon: <UserRoundCog size={16} /> },
    { key: 'settings', label: 'Settings', icon: <Settings2 size={16} /> },
  ];
  const tabs = (compact: boolean) => items.map(item => <WorkspaceTab key={`${compact ? 'mobile' : 'wide'}-${item.key}`} compact={compact} active={view === item.key} onClick={() => onChange(item.key)} icon={item.icon} label={item.label} badge={item.badge} orderBadge={item.key === 'tables'} />);

  const navLabel = role === 'waiter' ? 'Waiter workspace' : 'Staff workspace';
  return <>
    <nav aria-label={navLabel} className="hidden h-fit flex-col gap-2 rounded-2xl border border-[#E6E2D8] p-2 dark:border-[#2F3B32] lg:flex">{tabs(false)}</nav>
    <nav aria-label={navLabel} className={`fixed inset-x-0 bottom-0 z-30 grid ${items.length > 5 ? 'grid-cols-6' : 'grid-cols-5'} gap-1 border-t border-[#E6E2D8] bg-white/95 px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_24px_rgba(0,0,0,.12)] backdrop-blur dark:border-[#2F3B32] dark:bg-[#1A201B]/95 lg:hidden`}>{tabs(true)}</nav>
  </>;
}

function WorkspaceTab({ active, onClick, icon, label, badge, orderBadge, compact = false }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; badge?: number; orderBadge?: boolean; compact?: boolean }) {
  const shape = compact ? 'flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] leading-tight' : `${button} inline-flex shrink-0 items-center gap-2`;
  const orderCountBadge = orderBadge && !!badge && <span aria-hidden="true" className={`inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-rose-700 px-1 text-[10px] font-extrabold leading-none tabular-nums text-white dark:bg-rose-300 dark:text-rose-950 ${compact ? 'absolute -right-3.5 -top-1' : ''}`}>{badge > 99 ? '99+' : badge}</span>;
  return <button type="button" className={`${shape} ${active ? 'border-[#283618] bg-[#283618] text-white dark:border-[#C5A059] dark:bg-[#C5A059] dark:text-[#131714]' : 'border-transparent hover:bg-[#F3EFEA] dark:hover:bg-[#242D26]'}`} aria-label={orderBadge && badge ? `${label}, ${badge} new ${badge === 1 ? 'order' : 'orders'} to confirm` : undefined} aria-pressed={active} onClick={onClick}>
    {orderBadge ? <span aria-hidden="true" className="relative">{icon}{compact && orderCountBadge}</span> : icon}<span>{label}</span>
    {orderBadge ? !compact && orderCountBadge : badge !== undefined && badge > 0 && <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${active ? 'bg-white/20' : 'bg-amber-100 text-amber-950 dark:bg-amber-950/50 dark:text-amber-100'}`}>{badge}</span>}
  </button>;
}

function ShiftSummary({ requests, userId, restaurant, onCoverageChanged }: { requests: ServiceRequest[]; userId: string; restaurant: ServiceRestaurant; onCoverageChanged: () => Promise<void> }) {
  const [availability, setAvailability] = useState<'available' | 'break' | 'off_shift'>(restaurant.availability ?? 'available');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const active = requests.filter(row => isOpenServiceRequest(row) && (row.assigned_to === userId || row.accepted_by === userId));
  const completedRecently = requests.filter(row => row.status === 'completed' && row.completed_by === userId && row.completed_at && Date.now() - Date.parse(row.completed_at) < 60 * 60_000).length;
  const overdue = active.filter(row => ['overdue', 'critical'].includes(serviceRequestUrgency(row))).length;

  async function setState(next: 'available' | 'break' | 'off_shift') {
    if (!supabase || busy) return;
    setBusy(true); setMessage('');
    try {
      const { data, error } = await supabase.rpc('service_set_availability', { p_restaurant: restaurant.id, p_availability: next });
      if (error || data !== true) {
        setMessage('Could not confirm your shift status. The last confirmed status is still shown.');
        return;
      }
      setAvailability(next);
      void onCoverageChanged();
      setMessage(`Status set to ${next === 'off_shift' ? 'off shift' : next}.`);
    } catch {
      setMessage('Could not confirm your shift status. The last confirmed status is still shown.');
    } finally { setBusy(false); }
  }

  return <section className="space-y-5" aria-labelledby="shift-summary-title">
    <div><p className="text-xs font-extrabold uppercase tracking-[.16em] text-[#8B6B2D] dark:text-[#D6B96D]">Your work at a glance</p><h2 id="shift-summary-title" className="mt-1 font-heading text-2xl font-extrabold">My shift</h2></div>

    <div className="rounded-3xl border border-[#E2E4DC] bg-white p-4 dark:border-[#354037] dark:bg-[#1A201B] sm:p-5"><h3 className="font-heading font-extrabold">Availability</h3><p className="mt-1 text-sm text-[#687368] dark:text-[#AAB4AA]">Managers use this when assigning or transferring a table. Off-shift staff stay visible in the roster for handover.</p>
      <div className="mt-3 flex flex-wrap gap-2">{(['available', 'break', 'off_shift'] as const).map(value => <button key={value} type="button" disabled={busy} aria-pressed={availability === value} onClick={() => void setState(value)} className={`${button} capitalize ${availability === value ? 'bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]' : ''}`}>{value.replace('_', ' ')}</button>)}</div>
      {availability === 'off_shift' && restaurant.tables.length > 0 && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/25 dark:text-amber-100">You still have {restaurant.tables.length} assigned table{restaurant.tables.length === 1 ? '' : 's'}. Ask a manager to transfer them before you leave.</p>}
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </div>
    <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4"><SummaryCard icon={<LayoutGrid size={18} />} label="Assigned tables" value={restaurant.tables.length} tone="olive" /><SummaryCard icon={<ListTodo size={18} />} label="Open tasks" value={active.length} tone={active.length ? 'amber' : 'green'} /><SummaryCard icon={<Clock3 size={18} />} label="Overdue tasks" value={overdue} tone={overdue ? 'amber' : 'green'} /><SummaryCard icon={<CheckCheck size={18} />} label="Completed this hour" value={completedRecently} tone="green" /></div>
    {active.length > 0 && <div className="space-y-2"><h3 className="font-heading font-extrabold">Tasks requiring your attention</h3>{active.map(row => <article key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E4DC] bg-white p-3 dark:border-[#354037] dark:bg-[#1A201B]"><span><strong>Table {row.table_key} · {actions[row.kind]}</strong><span className="block text-sm text-[#687368] dark:text-[#AAB4AA]">{staffRequestStatus[row.status]}{row.status === 'pending' && ` · waiting ${requestAgeMinutes(row.created_at)} min`}</span></span><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">{serviceRequestUrgency(row)}</span></article>)}</div>}
  </section>;
}

function ManagerOperations({ restaurantId }: { restaurantId: string }) {
  const [data, setData] = useState<ManagerData | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [rosterNeedsReview, setRosterNeedsReview] = useState(false);
  const rosterLoading = useRef(false);
  const [table, setTable] = useState('');
  const [waiter, setWaiter] = useState('');
  const [rules, setRules] = useState({ reminder: 5, manager: 10, critical: 15 });
  const getRoster = useCallback(async () => {
    const args = { p_restaurant: restaurantId };
    const result = await supabase!.rpc('foodlantern_manager_floor_roster', args);
    // Older backends still support manual assignment, but their fixed roster
    // alone cannot verify effective table coverage for recommendations.
    return result.error?.code === 'PGRST202' ? supabase!.rpc('service_manager_settings', args) : result;
  }, [restaurantId]);
  const load = useCallback(async (syncTiming = true) => {
    if (rosterLoading.current) return false;
    rosterLoading.current = true;
    setLoadingRoster(true);
    try {
      const { data: result, error } = await getRoster();
      if (error || !Array.isArray(result?.tables) || !Array.isArray(result?.staff)) {
        setRosterNeedsReview(true);
        setMessage('Manager controls could not refresh.');
        return false;
      }
      const snapshot = result as ManagerData;
      setData(snapshot);
      setRosterNeedsReview(false);
      setWaiter('');
      setMessage('');
      setTable(current => snapshot.tables.includes(current) ? current : snapshot.tables[0] ?? '');
      if (syncTiming && snapshot.escalation) {
        const { reminder_minutes, manager_minutes, critical_minutes } = snapshot.escalation;
        setRules({ reminder: reminder_minutes, manager: manager_minutes, critical: critical_minutes });
      }
      return true;
    } catch {
      setRosterNeedsReview(true);
      setMessage('Manager controls could not refresh.');
      return false;
    } finally {
      rosterLoading.current = false;
      setLoadingRoster(false);
    }
  }, [getRoster]);
  useEffect(() => { void load(); }, [load]);

  const staff = data?.staff ?? [];
  const seenIds = new Set<string>();
  const duplicateIds = new Set<string>();
  for (const member of staff) {
    if (!member || typeof member.id !== 'string') continue;
    if (seenIds.has(member.id)) duplicateIds.add(member.id);
    seenIds.add(member.id);
  }
  const manualStaff = staff.filter(member => member && typeof member.id === 'string' && member.id.trim() &&
    member.id === member.id.trim() && !duplicateIds.has(member.id) && Array.isArray(member.tables));
  const tableMembers = manualStaff.filter(member => member.tables.includes(table));
  const temporaryCover = manualStaff.filter(member => Array.isArray(member.coverage_tables) &&
    member.coverage_tables.includes(table) && !member.tables.includes(table));
  const recommendation = data && !rosterNeedsReview ? evaluateWaiterRecommendation(data.staff, table) : null;
  const recommendedWaiter = recommendation?.status === 'ready' ? recommendation.waiter : null;
  const assignmentsDisabled = busy || loadingRoster || rosterNeedsReview;

  async function reassign(target: string | null) {
    if (!table || !supabase || assignmentsDisabled || rosterLoading.current) return;
    setBusy(true); setMessage('');
    try {
      const { data: result, error } = await supabase.rpc('service_reassign_table', { p_restaurant: restaurantId, p_table: table, p_user: target });
      if (error || result !== true) {
        if (error?.code !== '22023') setRosterNeedsReview(true);
        setMessage(error?.code === '22023' ? 'Choose an active waiter and table, then try again.' : 'Could not confirm this table assignment. Refresh the roster before retrying.');
        return;
      }
      const refreshed = await load(false);
      setMessage((target ? 'Table responsibility updated.' : 'Table responsibility released.') + (refreshed ? '' : ' The roster could not refresh.'));
      setWaiter('');
    } catch {
      setRosterNeedsReview(true);
      setMessage('Could not confirm this table assignment. Refresh the roster before retrying.');
    } finally { setBusy(false); }
  }

  async function assignLightest() {
    if (!table || !supabase || assignmentsDisabled || rosterLoading.current || !recommendedWaiter) return;
    const confirmedTarget = recommendedWaiter.id;
    setBusy(true); setMessage('');
    try {
      const { data: latest, error: readError } = await getRoster();
      if (readError || !Array.isArray(latest?.tables) || !Array.isArray(latest?.staff)) { setRosterNeedsReview(true); setMessage('Could not check the current waiter workload. Refresh the roster and try again.'); return; }
      const snapshot = latest as ManagerData;
      setData(snapshot);
      if (!snapshot.tables.includes(table)) {
        setMessage('This table is no longer available. Review the updated roster.');
        return;
      }
      const latestRecommendation = evaluateWaiterRecommendation(snapshot.staff, table);
      if (latestRecommendation.status === 'already_covered') {
        setMessage('This table is now assigned or covered. No assignment was made.');
        return;
      }
      if (latestRecommendation.status !== 'ready') {
        setMessage('The previous recommendation is no longer verified. No assignment was made. You can still choose a waiter manually.');
        return;
      }
      const target = latestRecommendation.waiter;
      if (target.id !== confirmedTarget) {
        setMessage('The recommendation changed. Review the new waiter before assigning. No assignment was made.');
        return;
      }
      const { data: assigned, error } = await supabase.rpc('service_assign_unoccupied_table', { p_restaurant: restaurantId, p_table: table, p_user: target.id });
      if (error) {
        setRosterNeedsReview(true);
        setMessage(error.code === '22023' ? 'This table or waiter changed. Refresh the roster and try again.' : 'Could not confirm this assignment. Refresh the roster before retrying.');
        return;
      }
      if (assigned !== true) {
        await load(false);
        setMessage(assigned === false ? 'Another manager already assigned this table. No transfer was made.' : 'Could not confirm this assignment.');
        return;
      }
      setWaiter('');
      await load(false);
      setMessage(`Table ${table} assigned to ${target.display_name || target.email} using current workload counts.`);
    } catch {
      setRosterNeedsReview(true);
      setMessage('Could not balance this table. Refresh the roster and try again.');
    } finally { setBusy(false); }
  }

  async function saveRules() {
    if (!supabase || busy || loadingRoster || rosterLoading.current) return;
    setBusy(true); setMessage('');
    try {
      const { data: result, error } = await supabase.rpc('service_set_escalation_rules', { p_restaurant: restaurantId, p_reminder: rules.reminder, p_manager: rules.manager, p_critical: rules.critical });
      if (error || result !== true) {
        setMessage(error?.code === '22023' ? 'Use increasing thresholds: reminder, manager escalation, then critical.' : 'Could not confirm escalation timing. Review the current timing before retrying.');
        return;
      }
      const refreshed = await load();
      setMessage(refreshed ? 'Escalation timing saved. The database checks for overdue requests every minute.'
        : 'Escalation timing saved, but the current settings could not refresh.');
    } catch {
      setMessage('Could not confirm escalation timing. Review the current timing before retrying.');
    } finally { setBusy(false); }
  }

  return <section className="space-y-5" aria-labelledby="manager-operations">
    <header><p className="text-xs font-extrabold uppercase tracking-[.16em] text-[#8B6B2D] dark:text-[#D6B96D]">Service command</p><h2 id="manager-operations" className="mt-1 font-heading text-2xl font-extrabold">Team & assignments</h2><p className="mt-1 max-w-2xl text-sm text-[#636D64] dark:text-[#9BA69C]">Balance current table responsibility, open requests and staff availability. Assignment transfers are recorded in the staging audit history.</p></header>
    {message && <p role="status" className="text-sm">{message}</p>}
    <button type="button" className={button} aria-disabled={busy || loadingRoster} onClick={() => {
      if (!busy && !loadingRoster && !rosterLoading.current) void load(!data);
    }}>Refresh roster</button>
    <FloorModeSettings key={restaurantId} restaurant={restaurantId} />
    {data && rosterNeedsReview && <p className="text-sm">Showing the last confirmed roster. Refresh it before changing assignments.</p>}
    {!data && !message && <p role="status" className="text-sm">Loading roster…</p>}
    {data?.staff.length === 0 && <p className="rounded-2xl bg-[#F3EFEA] p-4 text-sm dark:bg-[#242D26]">No waiter accounts yet. Invite a waiter from Settings.</p>}
    {data && <>
      <section className="rounded-3xl border border-[#E2E4DC] bg-white p-4 dark:border-[#354037] dark:bg-[#1A201B] sm:p-5" aria-labelledby="escalation-rules-title"><div><h3 id="escalation-rules-title" className="font-heading text-lg font-extrabold">Service escalation timing</h3><p className="mt-1 text-sm text-[#687368] dark:text-[#AAB4AA]">Reminder, manager escalation and critical attention use these restaurant-specific minute thresholds. Defaults are 5, 10 and 15 minutes.</p></div><div className="mt-3 grid gap-3 sm:grid-cols-3"><label className="space-y-1 text-xs font-bold"><span>Waiter reminder · min</span><input className={input} type="number" min={1} max={60} value={rules.reminder} onChange={event => setRules(current => ({ ...current, reminder: Number(event.target.value) }))} /></label><label className="space-y-1 text-xs font-bold"><span>Manager escalation · min</span><input className={input} type="number" min={2} max={120} value={rules.manager} onChange={event => setRules(current => ({ ...current, manager: Number(event.target.value) }))} /></label><label className="space-y-1 text-xs font-bold"><span>Critical attention · min</span><input className={input} type="number" min={3} max={240} value={rules.critical} onChange={event => setRules(current => ({ ...current, critical: Number(event.target.value) }))} /></label></div><button type="button" className={button + ' mt-3'} disabled={busy || loadingRoster} onClick={() => void saveRules()}>Save timing</button></section>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(280px,.75fr)]">
      <section className="space-y-3 rounded-3xl border border-[#E2E4DC] bg-white p-4 dark:border-[#354037] dark:bg-[#1A201B] sm:p-5"><div><h3 className="font-heading text-lg font-extrabold">Transfer table responsibility</h3><p className="mt-1 text-sm text-[#687368] dark:text-[#AAB4AA]">A waiter can hold multiple tables. Each table has one primary assignment.</p></div>
        <label className="block space-y-1 text-xs font-bold"><span>Table</span><select className={input + ' bg-white dark:bg-[#1A201B]'} value={table} disabled={busy || loadingRoster} onChange={event => { setTable(event.target.value); setWaiter(''); }}><option value="">Choose a table</option>{data.tables.map(value => <option key={value} value={value}>Table {value}</option>)}</select></label>
        <p className="rounded-xl bg-[#F5F5F0] p-3 text-sm dark:bg-[#202720]">{rosterNeedsReview ? 'Last confirmed fixed assignment' : 'Fixed assignment'}: <strong>{tableMembers.length ? tableMembers.map(member => member.display_name || member.email).join(', ') : 'Unassigned'}</strong></p>
        {temporaryCover.length > 0 && <p className="text-sm">Current coverage: <strong>{temporaryCover.map(member => member.display_name || member.email).join(', ')}</strong></p>}
        <label className="block space-y-1 text-xs font-bold"><span>Available waiter</span><select className={input + ' bg-white dark:bg-[#1A201B]'} value={waiter} disabled={busy || loadingRoster} onChange={event => setWaiter(event.target.value)}><option value="">Choose a waiter</option>{manualStaff.filter(member => member.availability === 'available').map(member => <option key={member.id} value={member.id}>{member.display_name || member.email} · {isWorkloadCount(member.open_requests) ? member.open_requests : '—'} open tasks</option>)}</select></label>
        {recommendedWaiter && <aside className="rounded-2xl border border-[#C5A059]/40 bg-[#F8F4E7] p-3 dark:bg-[#29271F]">
          <p className="text-xs font-extrabold uppercase tracking-wide text-[#735A25] dark:text-[#D6B96D]">Lightest current workload</p>
          <p className="mt-1 text-sm"><strong>{recommendedWaiter.display_name || recommendedWaiter.email}</strong> · {recommendedWaiter.active_sessions} active tables · {recommendedWaiter.open_requests} open tasks · {recommendedWaiter.tables.length} assigned tables</p>
          <p className="mt-1 text-xs text-[#687368] dark:text-[#AAB4AA]">Sorted by active sessions + open tasks; assigned table count breaks ties. Counts refresh before assignment.</p>
          <button type="button" className={button + ' mt-3 bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'} disabled={assignmentsDisabled} onClick={() => void assignLightest()}>Assign to recommended waiter</button>
        </aside>}
        {data.staff.length > 0 && (recommendation?.status === 'unverified' || recommendation?.status === 'no_available') &&
          <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/25 dark:text-amber-100">
            {recommendation.status === 'unverified' ? 'Recommendation paused: current workload or coverage could not be verified for all available waiters. Refresh the roster or choose a waiter manually.' : 'No available waiter is ready for a new assignment.'}
          </p>}
        <div className="flex flex-wrap gap-2"><button type="button" className={button + ' bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'} disabled={assignmentsDisabled || !table || !waiter} onClick={() => void reassign(waiter)}>{busy ? 'Saving…' : tableMembers.length ? 'Transfer table' : 'Assign table'}</button>{tableMembers.length > 0 && <button type="button" className={button} disabled={assignmentsDisabled} onClick={() => void reassign(null)}>Release assignment</button>}</div>
      </section>
      <section className="space-y-2"><h3 className="font-heading font-extrabold">Waiter workload</h3>{manualStaff.map(member => <article key={member.id} className="rounded-2xl border border-[#E2E4DC] bg-white p-3 dark:border-[#354037] dark:bg-[#1A201B]"><div className="flex items-center justify-between gap-2"><strong className="truncate">{member.display_name || member.email}</strong><span className={`rounded-full px-2 py-1 text-xs font-bold capitalize ${member.availability === 'available' ? 'bg-emerald-100 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100' : 'bg-[#ECEDE8] text-[#424C43] dark:bg-[#303A32] dark:text-[#D8DFD6]'}`}>{member.availability ?? 'Unknown'}</span></div><p className="mt-2 text-sm">{confirmedActiveSessions(member) ?? '—'} active sessions · {isWorkloadCount(member.open_requests) ? member.open_requests : '—'} open tasks · {member.tables.length} assigned tables</p><p className="mt-1 text-xs text-[#687368] dark:text-[#AAB4AA]">{isWorkloadCount(member.overdue_requests) ? member.overdue_requests : '—'} overdue · {isWorkloadCount(member.completed_recent) ? member.completed_recent : '—'} completed in last hour</p></article>)}
        {data.staff.length === 0 && <p className="rounded-2xl bg-[#F3EFEA] p-4 text-sm dark:bg-[#242D26]">Invite staff from Settings to assign a section.</p>}</section>
      </div>
    </>}
  </section>;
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
