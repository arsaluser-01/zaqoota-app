import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Heart, LogOut, Mail, ReceiptText, UserRound } from 'lucide-react';
import { getMenuCopy } from '../lib/menuCopy';
import type { MenuLanguage } from '../lib/menuLanguage';
import { ThemeToggle } from './ThemeToggle';
import { readGuestPalette, type GuestPalette } from '../lib/guestPalette';
import { customerSupabase } from '../lib/supabase';
import { buildCustomerAuthRedirect, readCustomerOrderHistory, requestCustomerSignInLink, type CustomerOrderHistoryEntry } from '../lib/customerAccounts';

type SignedInCustomer = { id: string; email?: string | null };
type OrderHistoryResult = { key: string; rows: CustomerOrderHistoryEntry[] | null };

export function CustomerAccount({ restaurantCode, table, palette = readGuestPalette(), language = 'original', onBack, onReorder }: { restaurantCode: string; table: string | null; palette?: GuestPalette; language?: MenuLanguage; onBack: () => void; onReorder: (order: CustomerOrderHistoryEntry) => void }) {
  const tr = getMenuCopy(language);
  const [email, setEmail] = useState('');
  const [customer, setCustomer] = useState<SignedInCustomer | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [historyResult, setHistoryResult] = useState<OrderHistoryResult>();
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const customerId = customer?.id;
  const historyKey = customerId && restaurantCode ? JSON.stringify([customerId, restaurantCode, historyAttempt]) : null;
  const currentHistory = historyResult?.key === historyKey ? historyResult : undefined;

  useEffect(() => {
    if (!customerSupabase) { setChecking(false); return; }
    let active = true;
    let authEventSeen = false;
    void customerSupabase.auth.getSession().then(({ data: { session }, error: sessionError }) => {
      if (!active || authEventSeen) return;
      if (sessionError) throw sessionError;
      setCustomer(session?.user ?? null);
      setChecking(false);
    }).catch(() => {
      if (!active || authEventSeen) return;
      setError("Could not check your account. You can still use the menu as a guest.");
      setChecking(false);
    });
    const { data: { subscription } } = customerSupabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      authEventSeen = true;
      setCustomer(session?.user ?? null);
      setChecking(false);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!historyKey || !customerId) return;
    let active = true;
    void readCustomerOrderHistory(restaurantCode, customerId).then(rows => {
      if (active) setHistoryResult({ key: historyKey, rows });
    }).catch(() => {
      if (active) setHistoryResult({ key: historyKey, rows: null });
    });
    return () => { active = false; };
  }, [historyKey, customerId, restaurantCode]);

  async function sendLink(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      await requestCustomerSignInLink(email, buildCustomerAuthRedirect(window.location.origin, restaurantCode, table));
      setMessage('Check your email for a secure sign-in link. Guest browsing and ordering remain available.');
    } catch (reason) {
      setError(language !== 'ur' && reason instanceof Error ? reason.message : 'Could not send the sign-in link.');
    } finally { setBusy(false); }
  }

  async function signOut() {
    if (!customerSupabase) return;
    const { error: signOutError } = await customerSupabase.auth.signOut();
    setError(signOutError?.message ?? '');
    if (!signOutError) {
      setCustomer(null);
      setHistoryResult(undefined);
    }
  }

  const card = 'rounded-[1.4rem] border border-[var(--gm-border)] bg-[var(--gm-card)]';
  const secondary = 'fl-chip inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-center text-sm font-bold';
  const primary = 'fl-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-center text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gm-accent)] disabled:opacity-60';
  const feedback = <>
    {message && !customer && <p role="status" className="mt-4 rounded-xl bg-[var(--gm-soft)] p-3 text-sm">{tr(message)}</p>}
    {error && <p role="alert" className="mt-4 rounded-xl bg-[#FDECE9] p-3 text-sm text-[#8B2F25] dark:bg-[#3B2421] dark:text-[#FFC8BE]">{tr(error)}</p>}
  </>;
  const orderStatuses = { submitted: 'Submitted', confirmed: 'Confirmed', served: 'Served' };

  return <main lang={language === 'ur' ? 'ur' : 'en'} dir={language === 'ur' ? 'rtl' : 'ltr'} data-guest-palette={palette} className="guest-menu px-3.5 pb-12 pt-4 sm:px-6 sm:pt-6">
    <div className="mx-auto w-full max-w-6xl">
      <div className="mb-4 flex items-center justify-between gap-3 sm:mb-6">
        <button type="button" onClick={onBack} className={secondary}>
          <ArrowLeft className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" /> {restaurantCode ? tr("Back to menu") : tr("Back to home")}
        </button>
        <ThemeToggle />
      </div>
      <header className="fl-hero flex flex-wrap items-center justify-between gap-4 rounded-[1.55rem] px-5 py-5 sm:px-8 sm:py-7">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <span className="fl-hero-accent grid size-11 shrink-0 place-items-center rounded-2xl border border-white/30 bg-black/20 sm:size-13">
            <UserRound className="size-5 sm:size-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="fl-hero-accent text-xs font-bold uppercase tracking-[.13em]">Daavaro</p>
            <h1 className="fl-section-heading font-heading text-2xl font-extrabold sm:text-4xl">{tr("Your account")}</h1>
          </div>
        </div>
        {restaurantCode && table && <span className="rounded-full border border-white/40 bg-black/20 px-3 py-1.5 text-xs font-bold">{tr("Table {table}", { table })}</span>}
      </header>

      {checking ? <p role="status" className={card + ' mt-4 p-5'}>{tr("Checking your account…")}</p> : customer ? (
        <div className="mt-4 space-y-5 sm:mt-5 sm:space-y-6">
          <section aria-labelledby="account-profile-title" className={card + ' flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5'}>
            <div className="min-w-0">
              <h2 id="account-profile-title" className="fl-muted text-xs font-bold uppercase tracking-wide">{tr("Signed in")}</h2>
              {customer.email && <p className="text-sm font-semibold [overflow-wrap:anywhere]" dir="auto">{customer.email}</p>}
            </div>
            <button type="button" onClick={() => void signOut()} className={secondary}><LogOut className="size-4" aria-hidden="true" /> {tr("Sign out")}</button>
          </section>
          {feedback}
          <section aria-labelledby="account-orders-title">
            <div className="mb-3">
              <h2 id="account-orders-title" className="fl-section-heading font-heading text-xl font-extrabold sm:text-2xl">{tr("Recent orders")}</h2>
              <p className="fl-muted mt-1 max-w-prose text-sm">{tr("Only orders placed while signed in at this restaurant appear here. Totals are estimates, not bills.")}</p>
            </div>
            {!restaurantCode ? <p className={card + ' p-5 text-sm'}>{tr("Open your account from a restaurant menu to see its orders.")}</p> : !currentHistory ? (
              <p role="status" className={card + ' p-5 text-sm'}>{tr("Loading recent orders…")}</p>
            ) : currentHistory.rows === null ? (
              <div className={card + ' space-y-3 p-5 text-sm'}>
                <p role="alert">{tr("Could not load your recent orders.")}</p>
                <button type="button" onClick={() => setHistoryAttempt(attempt => attempt + 1)} className={secondary}>{tr("Try again")}</button>
              </div>
            ) : currentHistory.rows.length === 0 ? (
              <div className={card + ' p-5'}>
                <ReceiptText className="fl-muted mb-2 size-5" aria-hidden="true" />
                <p className="font-bold">{tr("No orders yet")}</p>
                <p className="fl-muted mt-1 text-sm">{tr("Orders you place here while signed in will appear in this list.")}</p>
                <button type="button" onClick={onBack} className={secondary + ' mt-3'}>{tr("Browse the menu")}</button>
              </div>
            ) : <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {currentHistory.rows.map(order => <li key={order.id} className={card + ' flex min-w-0 flex-col p-4 sm:p-5'}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-heading text-base font-extrabold">{tr("Order {count}", { count: order.batch_no })}</h3>
                    <time className="fl-muted block text-xs" dateTime={order.created_at}>{new Date(order.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time>
                  </div>
                  <span className="fl-action-swatch rounded-full border px-2.5 py-1 text-xs font-bold">{tr(orderStatuses[order.status] ?? order.status)}</span>
                </div>
                <ul className="my-3 flex-1 space-y-1.5 border-y border-[var(--gm-border)] py-3 text-sm [overflow-wrap:anywhere]">
                  {order.lines.map((line, index) => <li key={index} className="flex gap-2"><span className="fl-muted shrink-0 font-semibold tabular-nums">{line.quantity} ×</span><span className="min-w-0">{line.name}</span></li>)}
                </ul>
                <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm"><span className="fl-muted">{tr("Estimated total")}</span><strong className="tabular-nums">{order.currency ?? ''} {Number(order.estimated_total).toLocaleString()}</strong></p>
                {table && <button type="button" onClick={() => onReorder(order)} className={primary + ' mt-3 w-full'}>{tr("Add items to table order")}</button>}
              </li>)}
            </ul>}
          </section>
        </div>
      ) : (
        <div className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,.8fr)] sm:mt-5">
          <section aria-labelledby="account-signin-title" className={card + ' p-4 sm:p-6'}>
            <h2 id="account-signin-title" className="fl-section-heading font-heading text-xl font-extrabold sm:text-2xl">{tr("Sign in")}</h2>
            <p className="fl-muted mb-5 mt-1 text-sm">{tr("We’ll email you a sign-in link. No password needed.")}</p>
            <form onSubmit={event => void sendLink(event)} className="space-y-3">
              <label htmlFor="customer-account-email" className="block text-sm font-bold">{tr("Email address")}</label>
              <input id="customer-account-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} className="fl-search min-h-12 w-full rounded-xl border px-4 text-base [&::placeholder]:opacity-75" placeholder="you@example.com" />
              <button type="submit" disabled={busy} className={primary + ' w-full'}><Mail className="size-4 shrink-0" aria-hidden="true" />{busy ? tr("Sending link…") : tr("Email me a sign-in link")}</button>
            </form>
            <p className="fl-muted mt-3 text-sm"><a href="/privacy" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center underline underline-offset-2">{tr("How we use your information")}</a></p>
            {feedback}
          </section>
          <aside aria-label={tr("Account benefits")} className={card + ' p-4 sm:p-6'}>
            <h2 className="font-heading text-base font-extrabold">{tr("What signing in gives you")}</h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li className="flex items-center gap-2.5"><Heart className="fl-muted size-4 shrink-0" aria-hidden="true" /> {tr("Saved dishes across your devices")}</li>
              <li className="flex items-center gap-2.5"><ReceiptText className="fl-muted size-4 shrink-0" aria-hidden="true" /> {restaurantCode ? tr("Order history for this restaurant") : tr("Order history when you open a restaurant menu")}</li>
            </ul>
            <p className="fl-muted mt-4 border-t border-[var(--gm-border)] pt-3 text-sm">{tr("You can still browse and order as a guest.")}</p>
          </aside>
        </div>
      )}
    </div>
  </main>;
}
