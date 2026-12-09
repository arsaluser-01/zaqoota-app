import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Gift } from 'lucide-react';
import {
  isLoyaltyCredential, loyaltyButton, loyaltyField, loyaltyPanel, presentCard, readCard, readCustomerLoyaltyHistory,
  type Card, type Code, type CustomerLoyaltyEntry, type CustomerLoyaltyHistory, type LoyaltyAction, type Program,
} from '../lib/loyalty';

import LoyaltyCodeCard from './LoyaltyCodeCard';

export function LoyaltyCardView({ program, restaurant, balance, currency, joined = true }: {
  program: Program; restaurant: string; balance: number; currency: string; joined?: boolean;
}) {
  const rewards = Math.floor(balance / program.target);
  return <div className="space-y-2 rounded-xl border border-[#D9C99F] bg-[#F8F3E8] p-4 text-start text-[#152E2B] [overflow-wrap:anywhere]">
    <p className="text-xs font-semibold uppercase tracking-wide">{restaurant}</p>
    <h3 className="text-xl font-bold">{program.name}</h3>
    <p className="font-semibold">{program.reward}</p>
    {joined ? <>
    <progress aria-label="Progress toward a reward" value={Math.min(balance, program.target)} max={program.target}
      className="h-3 w-full accent-[#88621E] dark:accent-[#C5A059]" />
    <p className="text-sm">{balance} earned stamps · {Math.max(program.target - balance, 0)} more for a reward</p>
    <p className="text-sm">Rewards available: {rewards}</p>
    </> : <p className="text-sm">Earn {program.target} {program.target === 1 ? 'stamp' : 'stamps'} from eligible purchases for a reward.</p>}
    {program.minimum_minor > 0 && <p className="text-sm">Minimum purchase: {currency} {(program.minimum_minor / 100).toFixed(2)}</p>}
    <p className="text-sm">Staff must verify an eligible paid purchase before adding a stamp.</p>
    {program.terms && <p className="whitespace-pre-wrap text-sm">{program.terms}</p>}
  </div>;
}

export function LoyaltyActivity({ entries }: { entries: CustomerLoyaltyEntry[] }) {
  if (!entries.length) return <p className="text-sm">No stamp or reward activity yet.</p>;
  return <ol className="space-y-2">
    {entries.map(entry => <li key={entry.id} className="rounded-xl border border-[#E6E2D8] p-3 text-sm dark:border-[#2F3B32]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{entry.kind === 'award' ? 'Stamp earned' : entry.kind === 'redeem' ? 'Reward redeemed' : 'Balance adjustment'}</strong>
        <span>{entry.delta > 0 ? '+' : ''}{entry.delta} · Balance {entry.balance_after}</span>
      </div>
      {entry.reward && <p>{entry.reward}</p>}
      <time className="text-xs text-[#636D64] dark:text-[#9BA69C]" dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString()}</time>
    </li>)}
  </ol>;
}

export function LoyaltyEntrySummary({ program, memberBalance }: { program: Program; memberBalance: number | null }) {
  const label = memberBalance === null ? 'See rewards and how to join'
    : memberBalance >= program.target ? 'You have a reward to claim'
    : `${memberBalance} of ${program.target} stamps toward a reward`;
  return <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-xl px-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#286855] dark:focus-visible:outline-[#F6C66A] [&::-webkit-details-marker]:hidden">
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#F6C66A]/45 text-[#253B31] dark:bg-[#F6C66A]/20 dark:text-[#F6C66A]"><Gift aria-hidden="true" className="size-5" /></span>
    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
      <span className="block text-[10px] font-bold uppercase tracking-widest text-[#4d6252] dark:text-[#b6c4b6]">Restaurant rewards</span>
      <strong className="block text-base"><bdi>{program.name}</bdi></strong>
      <span className="block text-sm">{label}</span>
    </span>
    <ChevronDown aria-hidden="true" className="size-5 shrink-0 group-open:rotate-180" />
  </summary>;
}

export function MenuLoyalty({ code, onAvailabilityChange }: { code: string; onAvailabilityChange?: (state: { code: string; available: boolean }) => void }) {
  const key = 'zaqoota-loyalty:' + code;
  const disclosure = useRef<HTMLDetailsElement>(null);
  const credential = useRef<string | null>(null);
  const pendingJoin = useRef<string | null>(null);
  // A confirmed card refresh replaces the activity feed, including in-flight pages.
  const activityRevision = useRef(0);
  const [card, setCard] = useState<Card | null>(null);
  const [presented, setPresented] = useState<(Code & { action: LoyaltyAction }) | null>(null);
  const [restore, setRestore] = useState('');
  const [showBackup, setShowBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [activity, setActivity] = useState<CustomerLoyaltyHistory | null>(null);
  const [activityPage, setActivityPage] = useState(0);
  const [activityBusy, setActivityBusy] = useState(false);
  const [activityError, setActivityError] = useState(false);
  const available = card?.enabled === true;

  useEffect(() => {
    onAvailabilityChange?.({ code, available });
  }, [available, code, onAvailabilityChange]);

  useEffect(() => {
    let mounted = true;
    const revision = activityRevision.current;
    const isCurrent = () => mounted && activityRevision.current === revision;
    if (code.toLowerCase() === 'demo') return;
    try {
      const saved = localStorage.getItem(key);
      credential.current = saved && isLoyaltyCredential(saved) ? saved : null;
    } catch { /* The current tab can still use the card. */ }
    readCard(code, credential.current).then(async value => {
      if (!isCurrent()) return;
      setCard(value);
      if (value?.member && credential.current) {
        try {
          const history = await readCustomerLoyaltyHistory(code, credential.current);
          if (isCurrent()) setActivity(history);
        } catch { if (isCurrent()) setActivityError(true); }
      }
    }).catch(() => {});
    return () => { mounted = false; };
  }, [code, key]);

  async function load(secret: string | null, join = false) {
    const result = await readCard(code, secret, join);
    if (result && !result.member) throw new Error('Card not found');
    activityRevision.current += 1;
    setCard(result);
    setPresented(null);
    setActivity(null);
    setActivityPage(0);
    setActivityBusy(false);
    setActivityError(false);
    if (result?.member && secret) {
      credential.current = secret;
      try { localStorage.setItem(key, secret); } catch { setMessage('This browser cannot save the card. Keep your recovery key before closing the page.'); }
      try {
        setActivity(await readCustomerLoyaltyHistory(code, secret));
        setActivityError(false);
      } catch { setActivityError(true); }
    }
  }

  async function loadMoreActivity() {
    if (!credential.current || activityBusy || !activity?.has_more) return;
    const revision = activityRevision.current;
    const isCurrent = () => revision === activityRevision.current;
    setActivityBusy(true);
    try {
      const nextPage = activityPage + 1;
      const next = await readCustomerLoyaltyHistory(code, credential.current, nextPage);
      if (!isCurrent()) return;
      if (next) {
        setActivity(previous => ({ entries: [...(previous?.entries ?? []), ...next.entries], has_more: next.has_more }));
        setActivityPage(nextPage);
      }
      setActivityError(false);
    } catch { if (isCurrent()) setActivityError(true); }
    finally { if (isCurrent()) setActivityBusy(false); }
  }

  async function run(work: () => Promise<void>, error: string) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try { await work(); } catch { setMessage(error); } finally { setBusy(false); }
  }

  async function generate(action: LoyaltyAction) {
    if (!credential.current) return;
    const result = await presentCard(code, credential.current, action);
    if (!result) throw new Error('Code unavailable');
    setPresented({ ...result, action });
  }

  useEffect(() => {
    if (!available) return;
    const onRequest = (event: Event) => {
      if (!(event instanceof CustomEvent) || event.detail?.code !== code) return;
      const panel = disclosure.current;
      if (!panel) return;
      panel.open = true;
      panel.focus();
      panel.scrollIntoView?.({ block: 'nearest' });
      if (card?.member && !busy) void run(() => generate('award'), 'Could not create a stamp code.');
    };
    window.addEventListener('foodlantern:show-visit-stamp', onRequest);
    return () => window.removeEventListener('foodlantern:show-visit-stamp', onRequest);
  }, [available, code, card?.member, busy]);

  if (!card || !available) return null;
  const member = card.member;
  return <details ref={disclosure} id="restaurant-loyalty" tabIndex={-1} className={loyaltyPanel + ' group mx-auto w-full max-w-xl text-start text-[#253B31] dark:text-[#F8F3E8]'}>
    <LoyaltyEntrySummary program={card} memberBalance={member?.balance ?? null} />
    <div className="space-y-3 border-t border-[#D9C99F] px-3 pb-3 pt-3 dark:border-[#455145]">
    <LoyaltyCardView program={card} restaurant={card.restaurant_name} balance={member?.balance ?? 0} currency={card.currency} joined={!!member} />
    {member ? <>
      <p className="text-sm">Show a code to staff after an eligible purchase or when claiming a reward. Each code is valid for five minutes and can only be used once.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={loyaltyButton} disabled={busy}
          onClick={() => run(() => generate('award'), 'Could not create a stamp code.')}>Stamp code</button>
        <button type="button" className={loyaltyButton} disabled={busy || member.balance < card.target}
          onClick={() => run(() => generate('redeem'), 'Could not create a reward code. Refresh your card and try again.')}>Reward code</button>
        <button type="button" className={loyaltyButton} disabled={busy}
          onClick={() => run(() => load(credential.current), 'Could not refresh the card.')}>Refresh card</button>
      </div>
      {presented && <LoyaltyCodeCard key={presented.code} code={presented} action={presented.action} />}
      {member.last_redemption_at && <p className="text-sm">Last reward redeemed {new Date(member.last_redemption_at).toLocaleString()}.</p>}
      <section className="space-y-2" aria-labelledby="loyalty-activity-title">
        <h4 id="loyalty-activity-title" className="font-bold">Stamp and reward activity</h4>
        {activityError && <p role="status" className="text-sm">Activity could not load. Refresh your card to try again.</p>}
        {activity && <LoyaltyActivity entries={activity.entries} />}
        {activity?.has_more && <button type="button" className={loyaltyButton} disabled={activityBusy} onClick={() => void loadMoreActivity()}>
          {activityBusy ? 'Loading…' : 'Load older activity'}
        </button>}
      </section>
      <button type="button" className={loyaltyButton} onClick={() => setShowBackup(value => !value)} aria-expanded={showBackup}>
        {showBackup ? 'Hide recovery key' : 'Show recovery key'}
      </button>
      {showBackup && <div className="text-sm">
        <p>Keep this key private and save it somewhere safe. It opens your card on this restaurant’s menu from another device. If you lose the key and this browser’s data, the card cannot be recovered.</p>
        <code className="block select-all [overflow-wrap:anywhere]">{credential.current}</code>
      </div>}
    </> : <>
      <button type="button" className={loyaltyButton} disabled={busy} onClick={() => run(async () => {
        pendingJoin.current ||= crypto.randomUUID();
        await load(pendingJoin.current, true);
      }, 'Could not join the loyalty program.')}>Join rewards</button>
      <form className="space-y-2" onSubmit={event => {
        event.preventDefault();
        void run(() => load(restore.trim()), 'No card was found for that recovery key.');
      }}>
        <label className="block text-sm">Already a member? Enter your recovery key
          <input className={loyaltyField} autoComplete="off" spellCheck={false} value={restore}
            maxLength={36} onChange={event => setRestore(event.target.value)} />
        </label>
        <button type="submit" className={loyaltyButton} disabled={busy || !isLoyaltyCredential(restore.trim())}>Open card</button>
      </form>
    </>}
    {message && <p className="text-sm" role="status">{message}</p>}
    </div>
  </details>;
}
