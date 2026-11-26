import React, { useEffect, useRef, useState } from 'react';
import { LoyaltyCardView } from '../MenuLoyalty';
import { LoyaltyOperator } from '../LoyaltyOperator';
import { OwnerMessage } from './OwnerMessage';
import { adjust, loyaltyButton, loyaltyField, loyaltyPanel, readReport, saveProgram, toMinorUnits, type Program, type Report } from '../../lib/loyalty';
import type { OwnerRestaurant } from '../../types/owner';

function ProgramSettings({ restaurant, initial, onSaved }: { restaurant: OwnerRestaurant; initial: Program; onSaved: () => void }) {
  const [program, setProgram] = useState(initial);
  const [minimum, setMinimum] = useState((initial.minimum_minor / 100).toFixed(2));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  function change<K extends keyof Program>(key: K, value: Program[K]) {
    setProgram(previous => ({ ...previous, [key]: value }));
    setMessage('');
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    const minor = minimum.trim() ? toMinorUnits(minimum) : 0;
    if (minor === null || minor > 100000000 || !program.name.trim() || !program.reward.trim()) {
      setError(true);
      setMessage('Enter a program name, reward and valid minimum purchase.');
      return;
    }
    setBusy(true);
    try {
      await saveProgram(restaurant.id, { ...program, minimum_minor: minor });
      setError(false);
      setMessage('Program saved.');
      onSaved();
    } catch {
      setError(true);
      setMessage('Could not save the program.');
    } finally { setBusy(false); }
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
          <input className={loyaltyField} inputMode="decimal" maxLength={10} value={minimum} onChange={event => setMinimum(event.target.value)} />
        </label>
        <label className="block text-sm sm:col-span-2">Program terms
          <textarea className={loyaltyField} rows={2} maxLength={1000} value={program.terms} onChange={event => change('terms', event.target.value)} />
        </label>
        <div><button type="submit" className={loyaltyButton}>{busy ? 'Saving…' : 'Save program'}</button></div>
      </fieldset>
    </form>
    {message && <div role={error ? 'alert' : 'status'} className="text-sm"><OwnerMessage message={message} fallback="Could not save the program." /></div>}
    <p className="text-sm">Existing stamps carry over. Saving new requirements invalidates outstanding codes. Disabling the program pauses enrollment, stamp issuance and redemption while keeping balances.</p>
    <details className="space-y-2">
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Preview customer card</summary>
      <LoyaltyCardView program={{ ...program, target: Math.max(1, program.target), minimum_minor: toMinorUnits(minimum) ?? 0 }}
        restaurant={restaurant.name} balance={0} currency={restaurant.currency} />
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
    {initial && <ProgramSettings restaurant={restaurant} initial={initial} onSaved={update} />}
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
