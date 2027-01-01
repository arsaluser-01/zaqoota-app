import { readLoyaltyCardCredential, rememberLoyaltyCardCredential } from '../lib/loyaltyCardAccess';
import { GuestVisitDialog } from './GuestVisitDialog';
import { useMenuCopy } from '../lib/menuCopy';
import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronRight, Gift } from 'lucide-react';
import {
  isLoyaltyCredential, loyaltyButton, loyaltyField, readCard, readCustomerLoyaltyHistory,
  type Card, type CustomerLoyaltyEntry, type CustomerLoyaltyHistory, type Program,
} from '../lib/loyalty';

import { GuestRewardDish } from './GuestRewardDish';
import { primaryAction, quietAction, visitIcon, visitPanel, visitSubtext, visitTrigger } from './menuVisitPanel';

export function LoyaltyCardView({ program, restaurant, balance, currency, joined = true }: {
  program: Program; restaurant: string; balance: number; currency: string; joined?: boolean;
}) {
  const tr = useMenuCopy();
  // A card represents the current reward threshold, not a cumulative stamp history.
  // The ledger balance remains authoritative; never invent a guest/member balance.
  const target = program.target;
  const valid = Number.isInteger(target) && target >= 1 && target <= 50;
  const rewards = valid && joined ? Math.floor(balance / target) : 0;
  const filled = valid && joined ? Math.max(0, Math.min(balance, target)) : 0;
  const remaining = valid ? Math.max(target - balance, 0) : 0;
  const columns = target <= 5 ? target : target <= 12 ? 5 : 10;
  return <div className="space-y-3 text-start [overflow-wrap:anywhere] rtl:leading-[2.1]">
    <article data-loyalty-stamp-card="" className="relative isolate min-w-0 overflow-hidden rounded-[1.4rem] border border-[#A78B4A] bg-[#152E2B] p-4 text-[#F8F3E8] shadow-lg sm:p-5"
      style={{ backgroundImage: 'radial-gradient(ellipse at 100% 0%, var(--gm-glow, #365649) 0%, transparent 57%), linear-gradient(145deg, var(--gm-hero, #213D36), var(--gm-hero, #102824))' }}>
      <div aria-hidden="true" className="pointer-events-none absolute -end-12 -top-12 size-44 rounded-full border border-[#F6C66A]/15 before:absolute before:inset-3 before:rounded-full before:border before:border-[#F6C66A]/10" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-[#F6C66A] rtl:leading-[2.1]"><bdi>{restaurant}</bdi></p>
          <h3 className="mt-1 text-lg font-bold leading-tight rtl:leading-[2.1]"><bdi>{program.name}</bdi></h3>
        </div>
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#F6C66A]/40 bg-[#F6C66A]/10 text-[#F6C66A]"><Gift className="size-5" /></span>
      </div>
      <p className="relative mt-4 text-xs font-semibold text-[#F6C66A] rtl:leading-[2.1]">{tr("Your reward")}</p>
      <p className="relative mt-1 text-xl font-bold leading-tight rtl:mt-3 rtl:leading-[2.1]"><bdi>{program.reward}</bdi></p>
      {valid && <>
        <div aria-hidden="true" className="relative mt-4 grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, maxWidth: target <= 5 ? target * 58 : undefined }}>
          {Array.from({length: target}, (_, index) => {
            const stamped = index < filled;
            const final = index === target - 1;
            return <span key={index} data-stamp={stamped ? 'earned' : 'empty'} style={{ '--stamp': index } as React.CSSProperties} className={`grid aspect-square min-w-0 place-items-center rounded-full border-2 ${stamped
              ? 'border-[#F6C66A] bg-[#F6C66A] text-[#152E2B] shadow-sm'
              : 'border-dashed border-[#D5C5A5]/70 bg-[#F8F3E8]/5 text-[#E8D9BD]'}`}>
              {stamped ? <Check className={target > 12 ? 'size-3' : 'size-5'} strokeWidth={3} /> : final ? <Gift className={target > 12 ? 'size-3' : 'size-5'} /> : <span className="text-[10px] font-semibold tabular-nums">{index + 1}</span>}
            </span>;
          })}
        </div>
        {joined ? <div className="relative mt-4 space-y-2 border-t border-[#F6C66A]/25 pt-3">
          <progress aria-label={tr("Progress toward a reward")} value={filled} max={target} className="sr-only" />
          <p className="text-sm font-semibold rtl:leading-[2.1]">{tr('{balance} earned stamps · {remaining} more for a reward', {balance, remaining})}</p>
          <p className={`text-sm rtl:leading-[2.1] ${rewards > 0 ? 'font-bold text-[#F6C66A]' : 'text-[#E8D9BD]'}`}>{tr("Rewards available:")} {rewards}</p>
        </div> : <p className="relative mt-4 border-t border-[#F6C66A]/25 pt-3 text-sm text-[#E8D9BD] rtl:leading-[2.1]">{tr('Earn {count} {stamp} from eligible purchases for a reward.', {count: target, stamp: target === 1 ? 'stamp' : 'stamps'})}</p>}
      </>}
      {!valid && <p className="mt-3 text-sm">{tr("Reward details are unavailable.")}</p>}
    </article>
    <section className="space-y-1 rounded-xl border border-[#DDD0AD] p-3 text-sm rtl:leading-[2.1] dark:border-[#635636]">
      <h4 className="font-semibold">{tr("Reward terms")}</h4>
      {program.minimum_minor > 0 && <p>{tr("Minimum purchase:")} <bdi>{currency} {(program.minimum_minor / 100).toFixed(2)}</bdi></p>}
      <p>{tr("Have your card saved in this browser before the first order of your visit. An eligible visit earns a stamp automatically once staff confirm payment.")}</p>
      {program.terms && <p className="whitespace-pre-wrap"><bdi>{program.terms}</bdi></p>}
    </section>
  </div>;
}

export function LoyaltyActivity({ entries }: { entries: CustomerLoyaltyEntry[] }) {
  const tr = useMenuCopy();
  if (!entries.length) return <p className="text-sm">{tr("No stamp or reward activity yet.")}</p>;
  return <ol className="space-y-2">
    {entries.map(entry => <li key={entry.id} className="rounded-xl border border-paper-border p-3 text-sm dark:border-night-border">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{entry.kind === 'award' ? tr("Stamp earned") : entry.kind === 'redeem' ? tr("Reward redeemed") : tr("Balance adjustment")}</strong>
        <span>{entry.delta > 0 ? '+' : ''}{entry.delta} · {tr('Balance {balance}', {balance: entry.balance_after})}</span>
      </div>
      {entry.reward && <p>{entry.reward}</p>}
      <time className="text-xs text-ink-muted dark:text-cream-muted" dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString()}</time>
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

export function MenuLoyalty({ code, table, onAvailabilityChange }: { code: string; table?: string | null; onAvailabilityChange?: (state: { code: string; available: boolean }) => void }) {
  const tr = useMenuCopy();
  const key = 'zaqoota-loyalty:' + code;
  const dialogId = useId();
  const [open, setOpen] = useState(false);
  const credential = useRef<string | null>(null);
  const showRewards = useRef<() => void>(() => {});
  const pendingJoin = useRef<string | null>(null);
  // A confirmed card refresh replaces the activity feed, including in-flight pages.
  const activityRevision = useRef(0);
  const [card, setCard] = useState<Card | null>(null);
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
    credential.current = readLoyaltyCardCredential(code);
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
    setActivity(null);
    setActivityPage(0);
    setActivityBusy(false);
    setActivityError(false);
    if (result?.member && secret) {
      credential.current = secret;
      rememberLoyaltyCardCredential(code, secret);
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

  useEffect(() => {
    if (!available) return;
    const show = () => showRewards.current();
    const onHash = () => { if (location.hash === '#restaurant-loyalty') show(); };
    window.addEventListener('hashchange', onHash);
    onHash();
    return () => {
      window.removeEventListener('hashchange', onHash);
    };
  }, [available]);

  // Refresh on a fresh open, not on every paid-bill poll or while a reward QR is being used.
  const openRewards = () => {
    if (!open && card?.member && credential.current) void run(() => load(credential.current), 'Could not refresh the card.');
    setOpen(true);
  };

  useEffect(() => { showRewards.current = openRewards; });

  if (!card || !available) return null;
  const member = card.member;
  return <section id="restaurant-loyalty" className={visitPanel + ' text-start'}>
    <LoyaltyEntrySummary program={card} memberBalance={member?.balance ?? null} dialogId={dialogId} onOpen={openRewards} />
    <GuestVisitDialog id={dialogId} open={open} onDismiss={() => { setOpen(false); setShowBackup(false); }} title={tr("Restaurant rewards")}>
    <LoyaltyCardView program={card} restaurant={card.restaurant_name} balance={member?.balance ?? 0} joined={Boolean(member)} currency={card.currency} />
    {member ? <>
      {credential.current && <GuestRewardDish key={JSON.stringify([code, table, activityRevision.current])} code={code} table={table} credential={credential.current}
        open={open} eligible={member.balance >= card.target} onQueued={balance => {
          if (balance !== undefined) setCard(previous => previous?.member
            ? { ...previous, member: { ...previous.member, balance } } : previous);
          void run(() => load(credential.current), 'Could not refresh the card.');
        }} />}
      <button type="button" className={loyaltyButton} disabled={busy}
        onClick={() => run(() => load(credential.current), 'Could not refresh the card.')}>{tr("Refresh card")}</button>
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
      <p className="text-sm">{tr("Join or restore your card in this browser before your first order to earn an automatic stamp on eligible paid visits.")}</p>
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

    </>}
    {message && <p className="text-sm" role="status">{tr(message)}</p>}
    </GuestVisitDialog>
  </section>;
}
