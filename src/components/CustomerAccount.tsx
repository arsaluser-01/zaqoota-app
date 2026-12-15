import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Mail, Utensils } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { customerSupabase } from '../lib/supabase';
import { buildCustomerAuthRedirect, readCustomerOrderHistory, requestCustomerSignInLink, type CustomerOrderHistoryEntry } from '../lib/customerAccounts';

type SignedInCustomer = { id: string; email?: string | null };
type OrderHistoryResult = { key: string; rows: CustomerOrderHistoryEntry[] | null };

export function CustomerAccount({ restaurantCode, table, onBack, onReorder }: { restaurantCode: string; table: string | null; onBack: () => void; onReorder: (order: CustomerOrderHistoryEntry) => void }) {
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
      setError('Could not check your account. You can still use the menu as a guest.');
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
      setError(reason instanceof Error ? reason.message : 'Could not send the sign-in link.');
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

  return <main className="min-h-screen bg-[#FAF8F5] px-4 py-8 text-[#1C2520] dark:bg-[#131714] dark:text-[#F5F2EB]">
    <div className={`mx-auto w-full ${customer && restaurantCode ? 'max-w-6xl' : 'max-w-xl'}`}>
      <div className="mb-7 flex items-center justify-between">
        <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#E6E2D8] px-3 text-sm font-semibold dark:border-[#2F3B32]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to menu
        </button>
        <ThemeToggle />
      </div>
      <section className="rounded-3xl border border-[#C5A059]/35 bg-white p-6 shadow-sm dark:bg-[#1A201B]">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#283618] text-[#EADCB9] dark:bg-[#C5A059] dark:text-[#131714]"><Utensils className="h-6 w-6" aria-hidden="true" /></span>
          <div><p className="text-xs font-bold uppercase tracking-widest text-[#9E7B35] dark:text-[#C5A059]">Customer account</p><h1 className="font-heading text-xl font-extrabold">Your Zaqoota visits</h1></div>
        </div>
        {checking ? <p role="status">Checking your account…</p> : customer ? <>
          <p className="max-w-prose break-words text-sm text-[#636D64] dark:text-[#9BA69C]">{customer.email ? `Signed in as ${customer.email}.` : 'Signed in.'} Your saved dishes and eligible orders are scoped to each restaurant.</p>
          <button type="button" onClick={() => void signOut()} className="mt-4 min-h-11 rounded-xl border border-[#E6E2D8] px-4 text-sm font-bold dark:border-[#2F3B32]">Sign out of customer account</button>
          <div className="mt-7 border-t border-[#E6E2D8] pt-5 dark:border-[#2F3B32]">
            <h2 className="font-heading text-lg font-extrabold">Recent orders</h2>
            <p className="mb-4 text-xs text-[#636D64] dark:text-[#9BA69C]">Only orders submitted while signed in appear here. QR guest orders remain private. Totals are estimates, not a POS bill.</p>
            {!restaurantCode ? <p className="text-sm">Open this page from a restaurant menu to view its orders.</p> : !currentHistory ? <p role="status" className="text-sm">Loading recent orders…</p> : currentHistory.rows === null ? (
              <div className="space-y-2 rounded-xl bg-[#F3EFEA] p-4 text-sm dark:bg-[#242D26]">
                <p role="alert">Could not load your recent orders.</p>
                <button type="button" onClick={() => setHistoryAttempt(attempt => attempt + 1)} className="min-h-11 rounded-xl border border-[#E6E2D8] px-3 font-bold dark:border-[#2F3B32]">Try again</button>
              </div>
            ) : currentHistory.rows.length === 0 ? <p className="rounded-xl bg-[#F3EFEA] p-4 text-sm dark:bg-[#242D26]">No eligible orders for this restaurant yet.</p> : <ul className="grid gap-3 md:grid-cols-2">
              {currentHistory.rows.map(order => <li key={order.id} className="min-w-0 rounded-2xl border border-[#E6E2D8] p-4 dark:border-[#2F3B32]">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold">Order {order.batch_no}</p><p className="text-xs text-[#636D64] dark:text-[#9BA69C]">{new Date(order.created_at).toLocaleString()} · {order.status}</p></div><p className="font-extrabold">{order.currency ?? ''} {Number(order.estimated_total).toLocaleString()}</p></div>
                <ul className="mt-3 space-y-1 break-words text-sm [overflow-wrap:anywhere]">{order.lines.map((line, index) => <li key={`${order.id}-${index}`}>{line.quantity} × {line.name}</li>)}</ul>
                {table && <button type="button" onClick={() => onReorder(order)} className="mt-4 min-h-11 rounded-xl bg-[#C5A059] px-4 text-sm font-extrabold text-[#131714]">Add these items to the current table order</button>}
              </li>)}
            </ul>}
          </div>
        </> : <>
          <p className="mb-5 text-sm leading-relaxed text-[#636D64] dark:text-[#9BA69C]">Sign in with an email link to sync favorites between devices and keep eligible signed-in orders. You can still browse and order as a guest.</p>
          <form onSubmit={event => void sendLink(event)} className="space-y-3">
            <label htmlFor="customer-account-email" className="block text-sm font-bold">Email address</label>
            <input id="customer-account-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} className="min-h-12 w-full rounded-xl border border-[#D6D2C8] bg-[#FAF8F5] px-4 text-base dark:border-[#3B483E] dark:bg-[#131714]" placeholder="you@example.com" />
            <button type="submit" disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#C5A059] px-4 font-extrabold text-[#131714] disabled:opacity-60"><Mail className="h-4 w-4" aria-hidden="true" />{busy ? 'Sending link…' : 'Email me a sign-in link'}</button>
          </form>
        </>}
        {message && <p role="status" className="mt-4 rounded-xl bg-[#EAF3E8] p-3 text-sm dark:bg-[#243428]">{message}</p>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-[#FDECE9] p-3 text-sm text-[#8B2F25] dark:bg-[#3B2421] dark:text-[#FFC8BE]">{error}</p>}
        {!restaurantCode && <p className="mt-5 text-xs text-[#636D64] dark:text-[#9BA69C]">For privacy, order history is not shown without a restaurant context.</p>}
      </section>
    </div>
  </main>;
}
