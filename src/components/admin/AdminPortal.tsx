import React, { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import {
  operatorMoney,
  operatorReport,
  OperatorRestaurant,
  readOperatorAccess,
} from '../../lib/operator';
import { ThemeToggle } from '../ThemeToggle';
import AdminBilling from './AdminBilling';
import AdminOverview from './AdminOverview';
import {
  adminLocation,
  readAdminLocation,
  restaurantIdValid,
} from '../../lib/adminNavigation';
const input =
  'w-full min-h-11 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#FAF8F5] dark:bg-[#242D26] px-3 py-2';
const button =
  'min-h-11 rounded-xl bg-[#283618] px-4 py-2 font-semibold text-white disabled:opacity-50 dark:bg-[#C5A059] dark:text-[#131714]';
const panel =
  'rounded-2xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-white dark:bg-[#1A201B] p-5';
export default function AdminPortal() {
  const [phase, setPhase] = useState<
    'checking' | 'login' | 'denied' | 'mfa' | 'allowed' | 'error'
  >('checking');
  const [error, setError] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false);
  const [factor, setFactor] = useState(''),
    [qr, setQr] = useState(''),
    [code, setCode] = useState('');
  const [search, setSearch] = useState(
      () => readAdminLocation(window.location.search).search,
    ),
    [offset, setOffset] = useState(
      () => readAdminLocation(window.location.search).offset,
    ),
    [rows, setRows] = useState<OperatorRestaurant[]>([]),
    [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<string | null>(
      () => readAdminLocation(window.location.search).restaurant,
    ),
    [detail, setDetail] = useState<any>(null),
    [plans, setPlans] = useState<any[]>([]),
    [loading, setLoading] = useState(false),
    [retry, setRetry] = useState(0);
  const controls = () => {
    const p = new URLSearchParams(window.location.search);
    return {
      view: p.get('view') === 'restaurants' ? 'restaurants' : 'overview',
      publication: p.get('publication') ?? 'all',
      status: p.get('status') ?? 'all',
      sort: p.get('sort') ?? 'newest',
    };
  };
  const [view, setView] = useState(() => controls().view),
    [publication, setPublication] = useState(() => controls().publication),
    [status, setStatus] = useState(() => controls().status),
    [sort, setSort] = useState(() => controls().sort),
    [dashboard, setDashboard] = useState<any>(null);
  function changeControls(next: Record<string, string>, resetPage = true) {
    const p = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(next)) {
      if (v === 'all' || v === 'newest' || v === 'overview') p.delete(k);
      else p.set(k, v);
    }
    p.delete('restaurant');
    if (resetPage) p.delete('offset');
    const url = '/admin' + (p.size ? '?' + p.toString() : '');
    window.history.pushState(
      { ...window.history.state, zaqootaAdmin: true },
      '',
      url,
    );
    const c = controls();
    setView(c.view);
    setPublication(c.publication);
    setStatus(c.status);
    setSort(c.sort);
    setSelected(null);
    if (resetPage) setOffset(0);
    setDetail(null);
    setError('');
    setLoading(true);
    setRetry((x) => x + 1);
  }
  const generation = useRef(0);
  function navigate(
    restaurant: string | null,
    replace = false,
    nextSearch = search,
    nextOffset = offset,
  ) {
    window.history[replace ? 'replaceState' : 'pushState'](
      { ...window.history.state, zaqootaAdmin: true },
      '',
      adminLocation(nextSearch, nextOffset, restaurant, window.location.search),
    );
    setDetail(null);
    setError('');
    setLoading(true);
    setSelected(restaurant);
    setSearch(nextSearch);
    setOffset(nextOffset);
  }
  useEffect(() => {
    const initial = readAdminLocation(window.location.search);
    // A fresh detail deep link gets a safe list entry behind it. Never use history.back()
    // for an in-app return action, whose previous entry might be another website.
    if (initial.restaurant && !window.history.state?.zaqootaAdmin) {
      const listParams = new URLSearchParams(window.location.search);
      listParams.set('view', 'restaurants');
      window.history.replaceState(
        { ...window.history.state, zaqootaAdmin: true },
        '',
        adminLocation(
          initial.search,
          initial.offset,
          null,
          listParams.toString(),
        ),
      );
      window.history.pushState(
        { zaqootaAdmin: true },
        '',
        adminLocation(
          initial.search,
          initial.offset,
          initial.restaurant,
          window.location.search,
        ),
      );
    }
    const restore = () => {
      const next = readAdminLocation(window.location.search);
      const c = controls();
      setView(c.view);
      setPublication(c.publication);
      setStatus(c.status);
      setSort(c.sort);
      setDetail(null);
      setError('');
      setLoading(true);
      setSelected(next.restaurant);
      setSearch(next.search);
      setOffset(next.offset);
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  const check = useCallback(async () => {
    const id = ++generation.current;
    setPhase('checking');
    setRows([]);
    setDetail(null);
    setPlans([]);
    setDashboard(null);
    setError('');
    setQr('');
    setCode('');
    if (!supabase) {
      setError('Operator sign-in is unavailable in this environment.');
      setPhase('error');
      return;
    }
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (id !== generation.current) return;
      if (!data.session) {
        setPhase('login');
        return;
      }
      const access = await readOperatorAccess(supabase);
      if (id !== generation.current) return;
      if (access === 'mfa') {
        const factors = await supabase.auth.mfa.listFactors();
        if (factors.error) throw factors.error;
        if (id !== generation.current) return;
        setFactor(
          factors.data.totp.find((x) => x.status === 'verified')?.id ?? '',
        );
      }
      setPhase(access);
    } catch (e: any) {
      if (id === generation.current) {
        const expired =
          [
            'PGRST301',
            'PGRST302',
            'PGRST303',
            'session_not_found',
            'refresh_token_not_found',
          ].includes(e?.code) || e?.status === 401;
        setPhase(expired ? 'login' : 'error');
        setError(
          expired
            ? 'Your session expired. Sign in again to return here.'
            : 'Operator access could not be verified. Please try again.',
        );
      }
    }
  }, []);
  useEffect(() => {
    void check();
    const { data } = supabase?.auth.onAuthStateChange(() => {
      generation.current++;
      setRows([]);
      setDetail(null);
      setPlans([]);
      setPhase('checking');
      setTimeout(() => void check(), 0);
    }) ?? { data: null };
    return () => {
      generation.current++;
      data?.subscription.unsubscribe();
    };
  }, [check]);
  useEffect(() => {
    if (phase !== 'allowed' || !supabase) return;
    let stale = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      setDetail(null);
      setRows([]);
      try {
        if (selected && !restaurantIdValid(selected))
          throw Error('Invalid restaurant link. Return to All restaurants.');
        const [data, versions] = await Promise.all([
          operatorReport(
            supabase!,
            selected
              ? 'get_operator_restaurant'
              : view === 'overview'
                ? 'get_operator_dashboard'
                : 'get_operator_restaurant_page',
            selected
              ? { p_restaurant: selected }
              : view === 'overview'
                ? {}
                : {
                    p_search: search,
                    p_offset: offset,
                    p_publication: publication,
                    p_status: status,
                    p_sort: sort,
                  },
          ),
          operatorReport(supabase!, 'get_operator_plans'),
        ]);
        if (stale) return;
        if (selected) setDetail(data);
        else if (view === 'overview') setDashboard(data);
        else {
          setRows(data.restaurants);
          setTotal(data.total);
        }
        setPlans(versions);
      } catch (e: any) {
        if (!stale) {
          setError(e.message);
          if (['42501', 'PGRST301', 'PGRST302', 'PGRST303'].includes(e.code))
            void check();
        }
      } finally {
        if (!stale) setLoading(false);
      }
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [
    phase,
    search,
    offset,
    selected,
    retry,
    check,
    view,
    publication,
    status,
    sort,
  ]);
  async function login(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw Error('Sign-in failed. Check your email and password.');
      setPassword('');
      await check();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function enroll() {
    if (!supabase) return;
    setBusy(true);
    setError('');
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Zaqoota operator ' + Date.now(),
      });
      if (error) throw error;
      setFactor(data.id);
      setQr(
        data.totp.qr_code.startsWith('data:')
          ? data.totp.qr_code
          : 'data:image/svg+xml;charset=utf-8,' +
              encodeURIComponent(data.totp.qr_code),
      );
    } catch {
      setError('Authenticator setup failed. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: factor,
        code,
      });
      if (error) throw error;
      await check();
    } catch {
      setError(
        'Verification failed. Enter the current six-digit authenticator code.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    generation.current++;
    setRows([]);
    setDetail(null);
    setPlans([]);
    setQr('');
    setFactor('');
    setSelected(null);
    setPhase('login');
    setError('');
    const result = await supabase?.auth.signOut();
    if (result?.error) {
      setPhase('error');
      setError('Sign-out could not be confirmed. Please retry.');
    }
  }
  return (
    <main className="min-h-screen bg-[#FAF8F5] text-[#1C2520] dark:bg-[#131714] dark:text-[#F5F2EB]">
      <header className="border-b border-[#E6E2D8] dark:border-[#2F3B32]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#9E7B35] dark:text-[#C5A059]">
              Zaqoota · Internal
            </p>
            <h1 className="text-xl font-bold">Restaurant management</h1>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            {phase !== 'login' && (
              <button
                onClick={() => void logout()}
                className="min-h-11 text-sm underline"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-5 p-5 sm:p-8">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-900 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-100"
          >
            {error}
          </div>
        )}
        {phase === 'checking' && <p role="status">Checking operator access…</p>}
        {phase === 'error' && (
          <button className={button} onClick={() => void check()}>
            Retry access check
          </button>
        )}
        {phase === 'login' && (
          <section className={panel + ' mx-auto max-w-md'}>
            <h2 className="text-lg font-bold">Operator sign-in</h2>
            <p className="my-3 text-sm">
              Use your assigned Zaqoota operator account. Authenticator
              verification is required.
            </p>
            <form onSubmit={login} className="space-y-4">
              <label className="block">
                Email
                <input
                  className={input}
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className="block">
                Password
                <input
                  className={input}
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <button className={button} disabled={busy}>
                Sign in
              </button>
            </form>
          </section>
        )}
        {phase === 'denied' && (
          <section className={panel}>
            <h2 className="font-bold">Operator access required</h2>
            <p className="mt-2">
              This account does not have internal management access.
            </p>
            <a className="mt-4 inline-block underline" href="/owner">
              Return to restaurant owner controls
            </a>
          </section>
        )}
        {phase === 'mfa' && (
          <section className={panel + ' mx-auto max-w-md'}>
            <h2 className="font-bold">Authenticator verification</h2>
            <p className="my-3 text-sm">
              Restaurant information stays locked until verification succeeds.
            </p>
            {!factor ? (
              <button
                className={button}
                disabled={busy}
                onClick={() => void enroll()}
              >
                Set up authenticator
              </button>
            ) : (
              <form className="space-y-4" onSubmit={verify}>
                {qr && (
                  <>
                    <p className="text-sm">
                      Scan with your authenticator app, then enter its code.
                    </p>
                    <img
                      className="h-52 w-52 rounded-lg bg-white p-3"
                      src={qr}
                      alt="Authenticator enrollment QR code"
                    />
                  </>
                )}
                <label className="block">
                  Six-digit code
                  <input
                    className={input}
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    required
                  />
                </label>
                <button disabled={busy} className={button}>
                  Verify
                </button>
              </form>
            )}
          </section>
        )}
        {phase === 'allowed' && (
          <>
            <nav
              aria-label="Admin sections"
              className="flex flex-wrap gap-2 border-b border-[#C5A059]/30 pb-4"
            >
              <button
                className={
                  view === 'overview' && !selected
                    ? button
                    : 'min-h-11 rounded-xl border border-[#C5A059]/50 px-4'
                }
                onClick={() => changeControls({ view: 'overview' })}
              >
                Overview
              </button>
              <button
                className={
                  view === 'restaurants' || selected
                    ? button
                    : 'min-h-11 rounded-xl border border-[#C5A059]/50 px-4'
                }
                onClick={() => changeControls({ view: 'restaurants' })}
              >
                Restaurants
              </button>
              <button
                className="ml-auto min-h-11 px-3 text-sm underline"
                onClick={() => setRetry((x) => x + 1)}
              >
                Refresh data
              </button>
            </nav>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">
                {selected
                  ? 'Restaurant details'
                  : view === 'overview'
                    ? 'Platform overview'
                    : 'Restaurants'}
              </h2>
              <span className="rounded-full border border-[#C5A059]/40 px-3 py-1 text-xs">
                Operator controls · MFA required
              </span>
            </div>
            {selected ? (
              <button
                className="min-h-11 underline"
                onClick={() => changeControls({ view: 'restaurants' }, false)}
              >
                ← All restaurants
              </button>
            ) : view === 'restaurants' ? (
              <div className={panel + ' grid gap-4 md:grid-cols-4'}>
                <label className="block max-w-md text-sm">
                  Search name or menu code
                  <input
                    className={input + ' mt-1'}
                    maxLength={100}
                    value={search}
                    onChange={(e) => {
                      navigate(null, true, e.target.value, 0);
                    }}
                  />
                </label>
                <label className="text-sm">
                  Publication
                  <select
                    className={input + ' mt-1'}
                    value={publication}
                    onChange={(e) =>
                      changeControls({ publication: e.target.value })
                    }
                  >
                    <option value="all">All publication states</option>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </label>
                <label className="text-sm">
                  Subscription
                  <select
                    className={input + ' mt-1'}
                    value={status}
                    onChange={(e) => changeControls({ status: e.target.value })}
                  >
                    {[
                      'all',
                      'active',
                      'grace',
                      'pending',
                      'upcoming',
                      'expired',
                      'suspended',
                      'unassigned',
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s === 'all'
                          ? 'All subscription states'
                          : s[0].toUpperCase() + s.slice(1)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  Sort by
                  <select
                    className={input + ' mt-1'}
                    value={sort}
                    onChange={(e) => changeControls({ sort: e.target.value })}
                  >
                    <option value="newest">Newest restaurant</option>
                    <option value="name">Restaurant name</option>
                    <option value="renewal">Renewal date</option>
                  </select>
                </label>
              </div>
            ) : null}
            {loading ? (
              <p role="status">Loading restaurants…</p>
            ) : error ? (
              <button className={button} onClick={() => setRetry((x) => x + 1)}>
                Retry loading
              </button>
            ) : !selected && view === 'overview' ? (
              <AdminOverview
                data={dashboard}
                onOpen={(id) => navigate(id)}
                onFilter={(status) =>
                  changeControls({
                    view: 'restaurants',
                    status,
                    publication: 'all',
                  })
                }
              />
            ) : selected ? (
              detail && (
                <>
                  <section className={panel}>
                    <h3 className="text-xl font-bold">
                      {detail.restaurant.name}
                    </h3>
                    <a
                      className="mt-2 inline-flex min-h-11 items-center text-sm underline"
                      href={
                        '/m/' +
                        encodeURIComponent(detail.restaurant.public_code)
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open public menu ↗
                    </a>
                    <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div>
                        <dt>Menu code</dt>
                        <dd>{detail.restaurant.public_code}</dd>
                      </div>
                      <div>
                        <dt>Publication</dt>
                        <dd>
                          {detail.restaurant.is_published
                            ? 'Published'
                            : 'Draft'}
                        </dd>
                      </div>
                      <div>
                        <dt>Package</dt>
                        <dd>
                          {detail.plan
                            ? `${detail.plan.name} · v${detail.plan.version}`
                            : 'Unassigned — no agreement created'}
                        </dd>
                      </div>
                      <div>
                        <dt>Renewal</dt>
                        <dd>
                          {detail.subscription?.paid_until
                            ? new Date(
                                detail.subscription.paid_until,
                              ).toLocaleDateString('en-PK', {
                                timeZone: 'Asia/Karachi',
                              })
                            : 'Not recorded'}
                        </dd>
                      </div>
                    </dl>
                  </section>
                  <AdminBilling
                    key={selected}
                    restaurant={selected}
                    plans={plans}
                    onChanged={() => setRetry((x) => x + 1)}
                    onAccessLost={check}
                  />
                </>
              )
            ) : (
              <>
                {!rows.length ? (
                  <section className={panel}>
                    No restaurants match this search.
                  </section>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {rows.map((r) => (
                      <button
                        key={r.id}
                        className={
                          panel +
                          ' text-left hover:border-[#C5A059] focus-visible:outline-2 focus-visible:outline-[#C5A059]'
                        }
                        onClick={() => navigate(r.id)}
                      >
                        <h3 className="font-bold">{r.name}</h3>
                        <p className="mt-1 text-xs">
                          {r.public_code} ·{' '}
                          {r.is_published ? 'Published' : 'Draft'}
                        </p>
                        <p className="my-4 font-semibold text-[#9E7B35] dark:text-[#C5A059]">
                          {r.plan_name
                            ? `${r.plan_name} · v${r.plan_version}`
                            : 'Package unassigned'}
                        </p>
                        <p className="text-sm">
                          Dishes {r.active_dishes}
                          {r.dish_limit != null ? ` / ${r.dish_limit}` : ''} ·
                          AR {r.active_ar}
                          {r.ar_limit != null ? ` / ${r.ar_limit}` : ''}
                        </p>
                        <p className="mt-2 text-xs">
                          Effective subscription:{' '}
                          {r.status ?? 'No subscription agreement'}
                        </p>
                        <p className="mt-2 text-xs opacity-75">
                          Menu{' '}
                          {r.is_published && r.effective_menu
                            ? 'live'
                            : 'not live'}{' '}
                          · AR{' '}
                          {r.is_published && r.effective_ar
                            ? 'available'
                            : 'off'}
                        </p>
                        {r.paid_until && (
                          <p className="mt-2 text-xs opacity-75">
                            Paid through{' '}
                            {new Date(r.paid_until).toLocaleDateString(
                              'en-PK',
                              { timeZone: 'Asia/Karachi' },
                            )}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                )}
                <nav
                  aria-label="Restaurant pages"
                  className="flex items-center gap-4"
                >
                  <button
                    className={button}
                    disabled={offset === 0}
                    onClick={() =>
                      navigate(null, false, search, Math.max(0, offset - 25))
                    }
                  >
                    Previous
                  </button>
                  <span className="text-sm">
                    {total
                      ? `${offset + 1}–${Math.min(offset + 25, total)} of ${total}`
                      : '0 restaurants'}
                  </span>
                  <button
                    className={button}
                    disabled={offset + 25 >= total}
                    onClick={() => navigate(null, false, search, offset + 25)}
                  >
                    Next
                  </button>
                </nav>
              </>
            )}
            <section className={panel}>
              <h3 className="font-bold">Versioned packages</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {plans.map((p) => (
                  <div key={p.id}>
                    <h4 className="font-semibold">
                      {p.name} · v{p.version}
                    </h4>
                    <p>{operatorMoney(p.monthly_price_paisa)}/month</p>
                    <p className="text-sm">
                      {p.dish_limit} active dishes · {p.ar_limit} AR
                    </p>
                    <p className="mt-2 text-xs">
                      Optional setup: {operatorMoney(p.setup_price_paisa)}
                      <br />
                      Approved standard model:{' '}
                      {operatorMoney(p.standard_model_price_paisa)} separately
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-sm">
                Setup and approved standard model creation are separate charges
                at the displayed package version’s rates. Photography is quoted
                separately. Ordering is not enabled.
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
