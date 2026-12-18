import { useEffect, useId, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { withTableConnectionDeadline } from '../lib/tableConnectionDeadline';
import { useMenuCopy } from '../lib/menuCopy';
import { loyaltyButton, loyaltyField } from '../lib/loyalty';

type Dish = { id: string; name: string };
type Offer = { options: Dish[]; balance: number; target: number };
type Pending = { id: string; dish: Dish };
type Result = { status: 'queued' | 'unavailable' | 'insufficient' | 'conflict'; balance?: number; ticket_status?: 'queued' | 'served' | 'cancelled' };
type Props = { code: string; table?: string | null; credential: string; open: boolean; eligible: boolean; onQueued: (balance?: number) => void };

export function parseGuestRewardOffer(value: unknown): Offer | null {
  if (!value || typeof value !== 'object') return null;
  const offer = value as Partial<Offer>;
  if (!Number.isSafeInteger(offer.balance) || !Number.isSafeInteger(offer.target) || offer.target! < 1 || offer.balance! < 0 || !Array.isArray(offer.options))
    throw new Error('Invalid reward options');
  return { balance: offer.balance!, target: offer.target!, options: offer.options.filter(option =>
    option && typeof option.id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(option.id) &&
    typeof option.name === 'string' && option.name.trim().length > 0) };
}

export function GuestRewardDish({ code, table, credential, open, eligible, onQueued }: Props) {
  const tr = useMenuCopy();
  const selectId = useId();
  const control = useRef<AbortController | null>(null);
  const pending = useRef<Pending | null>(null);
  const writing = useRef(false);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [reading, setReading] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<'uncertain' | Result['status']>();
  const [queued, setQueued] = useState<{dish: Dish; state: 'queued' | 'served' | 'cancelled'} | null>(null);

  useEffect(() => {
    const scope = new AbortController();
    control.current = scope;
    return () => { scope.abort(); control.current = null; };
  }, []);

  useEffect(() => {
    if (!open || !table || !eligible) { setReading(false); return; }
    const scope = new AbortController();
    const client = supabase;
    setReading(true);
    setReadFailed(false);
    void (async () => {
      try {
        if (!client) throw new Error('Reward connection unavailable');
        const { data, error } = await withTableConnectionDeadline(async signal =>
          client.rpc('foodlantern_guest_reward_dishes', { p_code: code, p_credential: credential }).abortSignal(signal), scope.signal);
        if (scope.signal.aborted) return;
        if (error) throw error;
        const next = parseGuestRewardOffer(data);
        setOffer(next);
        setSelected(value => next?.options.some(option => option.id === value) ? value : '');
      } catch {
        if (!scope.signal.aborted) { setOffer(null); setReadFailed(true); }
      } finally {
        if (!scope.signal.aborted) setReading(false);
      }
    })();
    return () => scope.abort();
  }, [code, table, credential, open, eligible, reload]);

  async function redeem() {
    const client = supabase, scope = control.current;
    if (!client || !scope || !open || !table || writing.current) return;
    const dish = offer?.options.find(option => option.id === selected);
    if (!pending.current && (!eligible || reading || readFailed || !offer || offer.balance < offer.target || !dish)) return;
    const attempt = pending.current ?? { id: crypto.randomUUID(), dish: dish! };
    pending.current = attempt;
    writing.current = true;
    setBusy(true);
    setOutcome(undefined);
    try {
      const { data, error } = await withTableConnectionDeadline(async signal =>
        client.rpc('foodlantern_redeem_reward_dish', {
          p_code: code, p_table: table, p_credential: credential, p_item_id: attempt.dish.id, p_request_id: attempt.id,
        }).abortSignal(signal), scope.signal);
      if (scope.signal.aborted) return;
      const result = data as Result | null;
      if (error || !result || !['queued', 'unavailable', 'insufficient', 'conflict'].includes(result.status))
        throw new Error('Reward result unknown');
      pending.current = null;
      setOutcome(result.status);
      setSelected('');
      if (result.status === 'queued') {
        setQueued({dish: attempt.dish, state: result.ticket_status ?? 'queued'});
        // Do not leave a stale offer enabled while the new balance loads.
        setOffer(null);
        onQueued(Number.isSafeInteger(result.balance) && result.balance! >= 0 ? result.balance : undefined);
      }
      setReload(value => value + 1);
    } catch {
      if (!scope.signal.aborted) setOutcome('uncertain');
    } finally {
      writing.current = false;
      if (!scope.signal.aborted) setBusy(false);
    }
  }

  if (!eligible && !queued && !busy && !pending.current && !outcome) return null;
  const options = offer && offer.balance >= offer.target ? offer.options : [];
  return <section className="space-y-2 rounded-xl border border-current/20 p-3">
    <h4 className="font-semibold">{tr('Redeem a reward dish')}</h4>
    {queued && <p role="status">{tr(queued.state === 'served' ? 'Your free reward, {dish}, was served.' :
      queued.state === 'cancelled' ? 'Your reward request was cancelled and the stamps were returned.' :
      '{dish} was sent to the kitchen as your free reward.', { dish: queued.dish.name })}</p>}
    {!table ? <p>{tr('Scan your table’s menu QR to choose a free reward dish.')}</p> : <>
      {outcome === 'uncertain' && <p role="status">{tr('Could not confirm the reward. Retry the same request to check what happened.')}</p>}
      {outcome === 'insufficient' && <p role="status">{tr('This card does not have enough stamps now.')}</p>}
      {outcome === 'conflict' && <p role="status">{tr('This reward request could not be matched. Ask staff to check the reward ticket before trying again.')}</p>}
      {outcome === 'unavailable' && <p role="status">{tr('This reward dish or table is no longer available.')}</p>}
      {pending.current ? <button type="button" className={loyaltyButton} disabled={busy} onClick={() => void redeem()}>
        {tr(busy ? 'Sending reward…' : 'Retry same reward request')}
      </button> : eligible && <>
        {reading ? <p role="status">{tr('Checking reward dishes…')}</p> :
          readFailed ? <button type="button" className={loyaltyButton} onClick={() => setReload(value => value + 1)}>{tr('Retry reward dishes')}</button> :
          options.length ? <>
            <label className="block" htmlFor={selectId}>{tr('Choose one free dish')}</label>
            <select className={loyaltyField} id={selectId} value={selected} onChange={event => setSelected(event.target.value)}>
              <option value="">{tr('Select a reward dish')}</option>
              {options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select>
            <button type="button" className={loyaltyButton} disabled={!selected} onClick={() => void redeem()}>{tr('Send free dish to kitchen')}</button>
          </> : <p>{tr('No reward dishes are currently available.')}</p>}
      </>}
    </>}
  </section>;
}
