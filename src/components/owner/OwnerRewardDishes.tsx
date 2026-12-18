import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { loyaltyButton, loyaltyField, loyaltyPanel } from '../../lib/loyalty';

type Choice = { id: string; name: string; selected: boolean; available: boolean };
const limit = 20;
const scope = (p_restaurant: string) => ({ p_restaurant });

export function parseRewardDishChoices(payload: unknown): Choice[] {
  const rows = (payload as { options?: unknown } | null)?.options;
  if (!Array.isArray(rows)) throw new Error('Missing reward dishes');
  const seen = new Set<string>();
  return rows.map(row => {
    if (typeof row?.id !== 'string' || !row.id || seen.has(row.id) || typeof row.name !== 'string' ||
        typeof row.selected !== 'boolean' || typeof row.available !== 'boolean') throw new Error('Invalid reward dish');
    seen.add(row.id);
    return { id: row.id, name: row.name, selected: row.selected, available: row.available };
  });
}

const selectedFrom = (choices: Choice[]) => new Set(choices.filter(choice => choice.selected).map(choice => choice.id));

export function OwnerRewardDishes({ restaurantId }: { restaurantId: string }) {
  const [choices, setChoices] = useState<Choice[]>();
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [needsReload, setNeedsReload] = useState(false);
  const [notice, setNotice] = useState('');
  const saving = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const apply = (value: Choice[]) => {
      setChoices(value);
      setSelected(selectedFrom(value));
      setNeedsReload(false);
      setNotice('');
    };
    const fail = () => { setNeedsReload(true); setNotice('Could not load reward dish choices. Reload to try again.'); };
    const timer = window.setTimeout(() => { controller.abort(); fail(); }, 10000);
    void (async () => {
      try {
        if (!supabase) throw new Error('Unavailable');
        const { data, error } = await supabase.rpc('foodlantern_owner_reward_dishes', scope(restaurantId)).abortSignal(controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) apply(parseRewardDishChoices(data));
      } catch {
        if (!controller.signal.aborted) fail();
      } finally { window.clearTimeout(timer); }
    })();
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [restaurantId, revision]);

  const original = selectedFrom(choices ?? []);
  const changed = original.size !== selected.size || [...selected].some(id => !original.has(id));
  const invalid = choices?.some(choice => selected.has(choice.id) && !choice.available) ?? false;
  const editable = Boolean(choices) && !needsReload && !busy;
  const needle = query.trim().toLowerCase();
  const visible = (choices ?? []).filter(choice => selected.has(choice.id) || (choice.available && choice.name.toLowerCase().includes(needle)));

  async function save() {
    if (!editable || !changed || invalid || selected.size > limit || saving.current || !supabase) return;
    const client = supabase;
    saving.current = true;
    setBusy(true);
    setNotice('');
    const controller = new AbortController();
    let timer: number | undefined;
    try {
      const result = await Promise.race([
        Promise.resolve(client.rpc('foodlantern_save_reward_dishes', {
          ...scope(restaurantId), p_item_ids: [...selected],
        }).abortSignal(controller.signal)),
        new Promise<never>((_, reject) => {
          timer = window.setTimeout(() => { reject(new Error('Timed out')); controller.abort(); }, 10000);
        }),
      ]);
      if (result.error) throw result.error;
      const next = parseRewardDishChoices(result.data);
      const confirmed = selectedFrom(next);
      if (confirmed.size !== selected.size || [...selected].some(id => !confirmed.has(id))) throw new Error('Save not confirmed');
      setChoices(next);
      setSelected(confirmed);
      setNotice('Reward dish choices saved.');
    } catch {
      setNeedsReload(true);
      setNotice('Could not confirm the save. Reload current choices before making more changes.');
    } finally {
      window.clearTimeout(timer);
      saving.current = false;
      setBusy(false);
    }
  }

  return <section className={loyaltyPanel}>
    <h3 className="font-bold">Reward dish choices</h3>
    <p className="text-sm">Choose up to 20 available dishes customers can pick from when redeeming a reward. Saving no dishes removes the dish choices without changing your reward text.</p>
    {!choices && !needsReload && <p role="status">Loading reward dish choices…</p>}
    {choices && <>
      <label className="block text-sm font-semibold">Find a dish
        <input type="search" className={loyaltyField} value={query} disabled={!editable} onChange={event => setQuery(event.target.value)} />
      </label>
      <p className="text-sm">{selected.size} of {limit} selected</p>
      {invalid && <p className="text-sm">Remove the unavailable choices before saving.</p>}
      <fieldset disabled={!editable} className="max-h-72 space-y-1 overflow-y-auto rounded-lg border border-current/20 p-2">
        <legend className="sr-only">Dishes eligible for redemption</legend>
        {visible.length === 0 && <p className="text-sm">{needle ? 'No matching eligible dishes.' : 'No eligible dishes available.'}</p>}
        {visible.map(choice => <label key={choice.id} className="flex min-h-10 items-center gap-2 break-words px-1 text-sm">
          <input type="checkbox" checked={selected.has(choice.id)} disabled={!selected.has(choice.id) && selected.size >= limit}
            onChange={event => {
              const checked = event.target.checked;
              setSelected(previous => {
                const next = new Set(previous);
                if (checked && choice.available && next.size < limit) next.add(choice.id);
                else if (!checked) next.delete(choice.id);
                return next;
              });
              setNotice('');
            }} />
          <span>{choice.name}{!choice.available && ' (unavailable)'}</span>
        </label>)}
      </fieldset>
      <button type="button" className={loyaltyButton} disabled={!editable || !changed || invalid || selected.size > limit} onClick={() => void save()}>
        {busy ? 'Saving…' : 'Save reward dishes'}
      </button>
    </>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {needsReload && <button type="button" className={loyaltyButton} onClick={() => {
      setChoices(undefined); setNeedsReload(false); setNotice(''); setRevision(value => value + 1);
    }}>Reload reward dishes</button>}
  </section>;
}
