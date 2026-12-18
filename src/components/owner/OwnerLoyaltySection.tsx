import OwnerBillSettings from "./OwnerBillSettings";
import React, { useEffect, useRef, useState } from 'react';
import { LoyaltyCardView } from '../MenuLoyalty';
import { LoyaltyOperator } from '../LoyaltyOperator';
import { OwnerRewardDishes } from './OwnerRewardDishes';
import { OwnerMessage } from './OwnerMessage';
import { adjust, loyaltyButton, loyaltyField, loyaltyPanel, readReport, saveProgram, type Program, type Report } from '../../lib/loyalty';
import type { OwnerRestaurant } from '../../types/owner';
import { loyaltyDraftChanges, prepareLoyaltyDraft } from '../../lib/ownerLoyaltyReview';

const programFieldNames = {
  enabled: 'Program availability', name: 'Program name', target: 'Stamps required', reward: 'Reward',
  minimum_minor: 'Minimum purchase', terms: 'Program terms',
} as const;

function ProgramSettings({ restaurant, initial, onSaved }: { restaurant: OwnerRestaurant; initial: Program; onSaved: () => void }) {
  const [saved, setSaved] = useState(initial);
  const [program, setProgram] = useState(initial);
  const [minimum, setMinimum] = useState((initial.minimum_minor / 100).toFixed(2));
  const [review, setReview] = useState(false);
  const [needsRecheck, setNeedsRecheck] = useState(false);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const draft = prepareLoyaltyDraft(program, minimum);
  const changes = draft ? loyaltyDraftChanges(saved, draft) : [];
  const clearReview = () => { setReview(false); setMessage(''); };
  function change<K extends keyof Program>(key: K, value: Program[K]) {
    setProgram(previous => ({ ...previous, [key]: value }));
    clearReview();
  }
  async function recheck() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const current = await readReport(restaurant.id, 0, true);
      setSaved(current.program);
      setReview(false);
      setNeedsRecheck(false);
      setError(false);
      setMessage('Current settings checked. Review any remaining changes before saving.');
    } catch {
      setError(true);
      setMessage('Could not recheck current settings. Your draft is unchanged.');
    } finally { setBusy(false); busyRef.current = false; }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busyRef.current || needsRecheck) return;
    if (!draft) {
      setError(true);
      setMessage('Check the name, reward, stamp threshold and minimum purchase. Use at most two decimal places for the purchase amount.');
      return;
    }
    if (!changes.length) return;
    if (!review) {
      setError(false);
      setMessage('');
      setReview(true);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      await saveProgram(restaurant.id, draft);
      setSaved(draft);
      setProgram(draft);
      setReview(false);
      setError(false);
      setMessage('Program saved.');
      onSaved();
    } catch {
      setError(true);
      setReview(false);
      setNeedsRecheck(true);
      setMessage('Could not confirm the save. Check current settings before trying again.');
    } finally { setBusy(false); busyRef.current = false; }
  }

  return <section className={loyaltyPanel}>
    <h3 className="font-bold">Program settings</h3>
    <form onSubmit={save} className="space-y-3">
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Loyalty program settings</legend>
        <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={program.enabled} onChange={event => change('enabled', event.target.checked)} /> Enable loyalty
        </label>
        <label className="block text-sm">Program name
          <input className={loyaltyField} required maxLength={80} value={program.name} onChange={event => change('name', event.target.value)} />
        </label>
        <label className="block text-sm">Stamps required
          <input type="number" className={loyaltyField} required min={1} max={50} step={1} value={program.target || ''} onChange={event => change('target', Number(event.target.value))} />
        </label>
        <label className="block text-sm">Reward
          <input className={loyaltyField} required maxLength={200} value={program.reward} onChange={event => change('reward', event.target.value)} />
        </label>
        <label className="block text-sm">Minimum purchase ({restaurant.currency}, optional)
          <input className={loyaltyField} inputMode="decimal" maxLength={10} value={minimum} onChange={event => { setMinimum(event.target.value); clearReview(); }} />
        </label>
        <label className="block text-sm sm:col-span-2">Program terms
          <textarea className={loyaltyField} rows={2} maxLength={1000} value={program.terms} onChange={event => change('terms', event.target.value)} />
        </label>
        {review && draft && changes.length > 0 && <section aria-label="Review loyalty changes" className="space-y-2 rounded-xl border border-current/20 p-3 sm:col-span-2">
          <h4 className="font-semibold">Review before saving</h4>
          <p className="text-sm">Changing: {changes.map(field => programFieldNames[field]).join(', ')}.</p>
          <p className="text-sm">Earned stamps stay in members’ balances. Saving invalidates outstanding one-time codes.</p>
          {draft.target !== saved.target && <p className="text-sm">The reward threshold will change from {saved.target} to {draft.target} stamps. Members’ reward eligibility may change.</p>}
          {draft.minimum_minor !== saved.minimum_minor && <p className="text-sm">The minimum on future qualifying purchases will change to {restaurant.currency} {(draft.minimum_minor / 100).toFixed(2)}.</p>}
          {!draft.enabled && saved.enabled && <p className="text-sm">Enrollment, stamp issuance and redemption will pause until the program is enabled again.</p>}
          <button type="button" className={loyaltyButton} onClick={clearReview}>Back to settings</button>
        </section>}
        <div><button type="submit" className={loyaltyButton} disabled={needsRecheck || (!!draft && !changes.length)}>
          {busy ? 'Saving…' : review ? 'Confirm and save' : 'Review changes'}
        </button></div>
      </fieldset>
    </form>
    {needsRecheck && <button type="button" className={loyaltyButton} disabled={busy} onClick={() => void recheck()}>Check current settings</button>}
    {message && <div role={error ? 'alert' : 'status'} className="text-sm"><OwnerMessage message={message} fallback="Could not save the program." /></div>}
    <details className="space-y-2">
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Preview customer card</summary>
      <p className="text-sm">Unsaved guest preview. Purchases do not award stamps automatically in this preview.</p>
      {!draft ? <p className="text-sm">Enter valid settings to see the card.</p>
        : draft.enabled ? <LoyaltyCardView program={draft} restaurant={restaurant.name} balance={0} joined={false} currency={restaurant.currency} />
          : <p className="text-sm">The rewards card is not shown to diners while the program is paused.</p>}
    </details>
  </section>;
}

function Adjustment({ restaurant, member, onChanged }: { restaurant: string; member: string; onChanged: () => void }) {
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const request = useRef('');
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !Number(delta) || !reason.trim()) return;
    setBusy(true);
    try {
      request.current ||= crypto.randomUUID();
      const balance = await adjust(restaurant, member, request.current, Number(delta), reason);
      setMessage('Adjustment recorded. Balance: ' + balance);
      request.current = '';
      setReason('');
      setDelta('');
      onChanged();
    } catch {
      setMessage('Could not record the adjustment. Check the balance and reason before trying again.');
    } finally { setBusy(false); }
  }
  return <details>
    <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">Adjust stamps</summary>
    <form className="space-y-2" onSubmit={submit}>
      <fieldset disabled={busy} className="space-y-2">
        <legend className="sr-only">Audit a stamp correction</legend>
        <label className="block text-sm">Stamps to add or subtract
          <input type="number" required min={-50} max={50} step={1} className={loyaltyField} value={delta}
            onChange={event => { setDelta(event.target.value); request.current = ''; }} />
        </label>
        <label className="block text-sm">Reason (include the original transaction if applicable)
          <input required maxLength={300} className={loyaltyField} value={reason}
            onChange={event => { setReason(event.target.value); request.current = ''; }} />
        </label>
        <button type="submit" className={loyaltyButton} disabled={!Number(delta) || !reason.trim()}>Record correction</button>
      </fieldset>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  </details>;
}

export function OwnerLoyaltySection({ restaurant }: { restaurant: OwnerRestaurant }) {
  const [initial, setInitial] = useState<Program>();
  const [members, setMembers] = useState(true);
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; report?: Report }>();
  const key = [restaurant.id, members, page].join('/');
  const report = loaded?.key === key ? loaded.report : undefined;
  const update = () => setRefresh(value => value + 1);
  useEffect(() => {
    let current = true;
    readReport(restaurant.id, page, members).then(report => {
      if (!current) return;
      setInitial(previous => previous ?? report.program);
      setLoaded({ key, report });
    }).catch(() => { if (current) setLoaded({ key }); });
    return () => { current = false; };
  }, [restaurant.id, page, members, key, refresh]);

  return <section className="min-w-0 space-y-4">
    <h2 className="font-heading text-2xl font-extrabold">Loyalty</h2>
    <OwnerBillSettings key={restaurant.id} restaurant={restaurant.id} />
    {initial && <ProgramSettings restaurant={restaurant} initial={initial} onSaved={update} />}
    <OwnerRewardDishes key={restaurant.id} restaurantId={restaurant.id} />
    {initial && <LoyaltyOperator restaurant={restaurant.id} currency={restaurant.currency} onConfirmed={update} />}
    <section className={loyaltyPanel}>
      <h3 className="font-bold">Member and transaction history</h3>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={loyaltyButton} aria-pressed={members} onClick={() => { setMembers(true); setPage(0); }}>Members</button>
        <button type="button" className={loyaltyButton} aria-pressed={!members} onClick={() => { setMembers(false); setPage(0); }}>Transactions</button>
        <button type="button" className={loyaltyButton} onClick={update}>Refresh</button>
      </div>
      {report ? <>
        <dl className="grid gap-2 text-sm sm:grid-cols-3">
          <div><dt>Enrolled members</dt><dd className="font-bold">{report.totals.members}</dd></div>
          <div><dt>Stamps issued</dt><dd className="font-bold">{report.totals.issued}</dd></div>
          <div><dt>Rewards redeemed</dt><dd className="font-bold">{report.totals.redeemed}</dd></div>
        </dl>
        {report.entries.length === 0 && <p className="text-sm">No entries yet.</p>}
        {report.entries.slice(0, 20).map(entry => <article key={entry.id} className="space-y-1 border-t border-[#E6E2D8] pt-2 text-sm [overflow-wrap:anywhere] dark:border-[#2F3B32]">
          {members ? <>
            <p>Card <code>{entry.id}</code></p>
            <p>{entry.balance} stamps · Joined {new Date(entry.joined_at ?? '').toLocaleDateString()}</p>
            <Adjustment restaurant={restaurant.id} member={entry.id} onChanged={update} />
          </> : <>
            <p className="font-semibold">{entry.kind === 'award' ? 'Stamp issued' : entry.kind === 'redeem' ? 'Reward redeemed' : 'Adjustment'} · {entry.delta} stamps</p>
            <p>Balance after: {entry.balance_after} · {new Date(entry.created_at ?? '').toLocaleString()}</p>
            <p>Transaction <code>{entry.id}</code> · Card <code>{entry.member_id}</code></p>
            <p>Operator <code>{entry.actor_id}</code></p>
            {entry.purchase_reference && <p>Receipt: {entry.purchase_reference}{entry.purchase_minor != null ? ' · ' + restaurant.currency + ' ' + (entry.purchase_minor / 100).toFixed(2) : ''}</p>}
            {entry.reward && <p>Reward: {entry.reward}</p>}
            {entry.adjustment_reason && <p>Reason: {entry.adjustment_reason}</p>}
          </>}
        </article>)}
        {(page > 0 || report.entries.length > 20) && <nav aria-label="Loyalty history pages" className="flex flex-wrap gap-2">
          <button type="button" className={loyaltyButton} disabled={!page} onClick={() => setPage(value => value - 1)}>Previous</button>
          <button type="button" className={loyaltyButton} disabled={report.entries.length <= 20} onClick={() => setPage(value => value + 1)}>Next</button>
        </nav>}
      </> : <p role="status" className="text-sm">{loaded?.key === key ? 'Could not load loyalty. Select Refresh to retry.' : 'Loading loyalty…'}</p>}
    </section>
  </section>;
}
