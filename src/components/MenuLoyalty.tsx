import { GuestVisitDialog } from './GuestVisitDialog';
import { useMenuCopy } from '../lib/menuCopy';
import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronRight, Gift } from 'lucide-react';
import {
  isLoyaltyCredential, loyaltyButton, loyaltyField, presentCard, readCard, readCustomerLoyaltyHistory,
  type Card, type Code, type CustomerLoyaltyEntry, type CustomerLoyaltyHistory, type LoyaltyAction, type Program,
} from '../lib/loyalty';

import LoyaltyCodeCard from './LoyaltyCodeCard';
import { primaryAction, quietAction, visitIcon, visitPanel, visitSubtext, visitTrigger } from './menuVisitPanel';

export function LoyaltyCardView({ program, restaurant, balance, currency, joined = true }: {
  program: Program; restaurant: string; balance: number; currency: string; joined?: boolean;
}) {
  const tr = useMenuCopy();
  const rewards = Math.floor(balance / program.target);
  return <div className="space-y-2 rounded-xl border border-[#D9C99F] bg-[#F8F3E8] p-4 text-start text-[#152E2B] [overflow-wrap:anywhere]">
    <p className="text-xs font-semibold uppercase tracking-wide">{restaurant}</p>
    <h3 className="text-xl font-bold">{program.name}</h3>
    <p className="font-semibold">{program.reward}</p>
    {joined ? <>
    <progress aria-label={tr("Progress toward a reward")} value={Math.min(balance, program.target)} max={program.target}
      className="h-3 w-full accent-[#88621E] dark:accent-[#C5A059]" />
    <p className="text-sm">{tr('{balance} earned stamps · {remaining} more for a reward', {balance, remaining: Math.max(program.target - balance, 0)})}</p>
    <p className="text-sm">{tr("Rewards available:")} {rewards}</p>
    </> : <p className="text-sm">{tr('Earn {count} {stamp} from eligible purchases for a reward.', {count: program.target, stamp: program.target === 1 ? 'stamp' : 'stamps'})}</p>}
    {program.minimum_minor > 0 && <p className="text-sm">{tr("Minimum purchase:")} {currency} {(program.minimum_minor / 100).toFixed(2)}</p>}
    <p className="text-sm">{tr("Staff must verify an eligible paid purchase before adding a stamp.")}</p>
    {program.terms && <p className="whitespace-pre-wrap text-sm">{program.terms}</p>}
  </div>;
}

export function LoyaltyActivity({ entries }: { entries: CustomerLoyaltyEntry[] }) {
  const tr = useMenuCopy();
  if (!entries.length) return <p className="text-sm">{tr("No stamp or reward activity yet.")}</p>;
  return <ol className="space-y-2">
    {entries.map(entry => <li key={entry.id} className="rounded-xl border border-[#E6E2D8] p-3 text-sm dark:border-[#2F3B32]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{entry.kind === 'award' ? tr("Stamp earned") : entry.kind === 'redeem' ? tr("Reward redeemed") : tr("Balance adjustment")}</strong>
        <span>{entry.delta > 0 ? '+' : ''}{entry.delta} · {tr('Balance {balance}', {balance: entry.balance_after})}</span>
      </div>
      {entry.reward && <p>{entry.reward}</p>}
      <time className="text-xs text-[#636D64] dark:text-[#9BA69C]" dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString()}</time>
    </li>)}
  </ol>;
}

export function LoyaltyEntrySummary({ program, memberBalance, dialogId, onOpen }: { program: Program; memberBalance: number | null; dialogId?: string; onOpen?: () => void }) {
  const tr = useMenuCopy();
  const label = memberBalance === null ? program.reward
    : memberBalance >= program.target ? tr('You have a reward to claim')
    : tr('{balance} of {target} stamps', {balance: memberBalance, target: program.target});
  return <button type="button" aria-haspopup="dialog" aria-controls={dialogId} onClick={onOpen} className={visitTrigger}>
    <span className={visitIcon}><Gift aria-hidden="true" className="size-5" /></span>
    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
      <strong className="block text-base">{tr("Restaurant rewards")}</strong>
      <span className={'block ' + visitSubtext}><bdi>{label}</bdi></span>
    </span>
    <ChevronRight aria-hidden="true" className="size-5 shrink-0 rtl:rotate-180" />
  </button>;
}

export function MenuLoyalty({ code, onAvailabilityChange }: { code: string; onAvailabilityChange?: (state: { code: string; available: boolean }) => void }) {
  const tr = useMenuCopy();
  const key = 'zaqoota-loyalty:' + code;
  const dialogId = useId();
  const [open, setOpen] = useState(false);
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
      setOpen(true);
      if (card?.member && !busy) void run(() => generate('award'), 'Could not create a stamp code.');
    };
    const show = () => setOpen(true);
    const onHash = () => { if (location.hash === '#restaurant-loyalty') show(); };
    window.addEventListener('foodlantern:show-visit-stamp', onRequest);
    window.addEventListener('hashchange', onHash);
    onHash();
    return () => {
      window.removeEventListener('foodlantern:show-visit-stamp', onRequest);
      window.removeEventListener('hashchange', onHash);
    };
  }, [available, code, card?.member, busy]);

  if (!card || !available) return null;
  const member = card.member;
  return <section id="restaurant-loyalty" className={visitPanel + ' text-start'}>
    <LoyaltyEntrySummary program={card} memberBalance={member?.balance ?? null} dialogId={dialogId} onOpen={() => setOpen(true)} />
    <GuestVisitDialog id={dialogId} open={open} onDismiss={() => { setOpen(false); setShowBackup(false); }} title={tr("Restaurant rewards")}>
    {member && <LoyaltyCardView program={card} restaurant={card.restaurant_name} balance={member.balance} currency={card.currency} />}
    {member ? <>
      <p className="text-sm">{tr("Show a code to staff after an eligible purchase or when claiming a reward. Each code is valid for five minutes and can only be used once.")}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryAction} disabled={busy}
          onClick={() => run(() => generate('award'), 'Could not create a stamp code.')}>{tr("Stamp code")}</button>
        <button type="button" className={loyaltyButton} disabled={busy || member.balance < card.target}
          onClick={() => run(() => generate('redeem'), 'Could not create a reward code. Refresh your card and try again.')}>{tr("Reward code")}</button>
        <button type="button" className={loyaltyButton} disabled={busy}
          onClick={() => run(() => load(credential.current), 'Could not refresh the card.')}>{tr("Refresh card")}</button>
      </div>
      {presented && <LoyaltyCodeCard key={presented.code} code={presented} action={presented.action} />}
      {member.last_redemption_at && <p className="text-sm">{tr('Last reward redeemed {date}.', {date: new Date(member.last_redemption_at).toLocaleString()})}</p>}
      <section className="space-y-2" aria-labelledby="loyalty-activity-title">
        <h4 id="loyalty-activity-title" className="font-bold">{tr("Stamp and reward activity")}</h4>
        {activityError && <p role="status" className="text-sm">{tr("Activity could not load. Refresh your card to try again.")}</p>}
        {activity && <LoyaltyActivity entries={activity.entries} />}
        {activity?.has_more && <button type="button" className={loyaltyButton} disabled={activityBusy} onClick={() => void loadMoreActivity()}>
          {activityBusy ? tr("Loading…") : tr("Load older activity")}
        </button>}
      </section>
      <button type="button" className={loyaltyButton} onClick={() => setShowBackup(value => !value)} aria-expanded={showBackup}>
        {showBackup ? tr("Hide recovery key") : tr("Show recovery key")}
      </button>
      {showBackup && <div className="text-sm">
        <p>{tr("Keep this key private and save it somewhere safe. It opens your card on this restaurant’s menu from another device. If you lose the key and this browser’s data, the card cannot be recovered.")}</p>
        <code className="block select-all [overflow-wrap:anywhere]">{credential.current}</code>
      </div>}
    </> : <>
      <div className="rounded-xl border border-[#DDD0AD] bg-[#F8F3E8] p-3 text-[#253B31] dark:border-[#635636] dark:bg-[#2A291D] dark:text-[#F5EBCE] [overflow-wrap:anywhere]">
        <p className="text-xs font-semibold"><bdi>{card.name}</bdi></p>
        <p className="mt-0.5 text-base font-bold"><bdi>{card.reward}</bdi></p>
        <p className="mt-1 text-sm">{tr('Earn {count} {stamp} on eligible paid visits to unlock this reward.', {count: card.target, stamp: card.target === 1 ? 'stamp' : 'stamps'})}</p>
      </div>
      <button type="button" className={primaryAction} disabled={busy} onClick={() => run(async () => {
        pendingJoin.current ||= crypto.randomUUID();
        await load(pendingJoin.current, true);
      }, 'Could not join the loyalty program.')}>{busy ? tr("Working…") : tr("Join rewards")}</button>
      <details className="rounded-xl">
        <summary className={quietAction + ' cursor-pointer content-center'}>{tr("Already a member? Open your card")}</summary>
        <form className="mt-2 space-y-2" onSubmit={event => {
          event.preventDefault();
          const secret = restore.trim();
          if (!isLoyaltyCredential(secret)) return;
          void run(() => load(secret), 'No card was found for that recovery key.');
        }}>
          <label className="block space-y-1 text-sm font-semibold">{tr("Recovery key")}
            <input type="password" className={loyaltyField} autoComplete="off" spellCheck={false} value={restore}
              maxLength={36} onChange={event => setRestore(event.target.value)} />
          </label>
          <button type="submit" className={loyaltyButton} disabled={busy || !isLoyaltyCredential(restore.trim())}>{tr("Open card")}</button>
        </form>
      </details>
      {(card.minimum_minor > 0 || card.terms) && <details>
        <summary className={quietAction + ' cursor-pointer content-center'}>{tr("Reward terms")}</summary>
        <div className={'space-y-1 p-2 [overflow-wrap:anywhere] ' + visitSubtext}>
          {card.minimum_minor > 0 && <p>{tr("Minimum purchase:")} {card.currency} {(card.minimum_minor / 100).toFixed(2)}</p>}
          {card.terms && <p className="whitespace-pre-wrap">{card.terms}</p>}
        </div>
      </details>}
    </>}
    {message && <p className="text-sm" role="status">{tr(message)}</p>}
    </GuestVisitDialog>
  </section>;
}
