import { useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { canBeBottledWater, readTableWater, type TableWater } from '../../lib/tableWater';
import type { MenuItem } from '../../types/menu';

const field = 'min-h-11 w-full rounded-lg border border-current/20 bg-transparent px-3 py-2 text-sm';
const action = 'min-h-11 rounded-lg border border-current/20 px-3 py-2 text-sm font-semibold disabled:opacity-55';

export default function OwnerWaterOptions({ restaurantId, menuItems }: { restaurantId: string; menuItems: Pick<MenuItem, 'id' | 'name' | 'price' | 'is_available' | 'is_archived'>[] }) {
  const [draft, setDraft] = useState<TableWater | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const active = useRef(false);
  const offered = menuItems.filter(canBeBottledWater);
  const missing = draft?.bottled_item_id && !offered.some(item => String(item.id) === draft.bottled_item_id);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let current = true;
    setPhase('loading');
    void (async () => {
      try {
        if (!supabase) throw new Error();
        const { data, error } = await supabase.rpc('get_owner_water_options', { p_restaurant: restaurantId }).abortSignal(controller.signal);
        if (error) throw error;
        if (current) { setDraft(readTableWater(data)); setPhase('ready'); }
      } catch { if (current) { setDraft(null); setPhase('failed'); } }
      finally { clearTimeout(timeout); }
    })();
    return () => { current = false; clearTimeout(timeout); controller.abort(); };
  }, [restaurantId, attempt]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !draft || phase !== 'ready' || savingRef.current || missing) return;
    savingRef.current = true; setSaving(true); setProblem(''); setNotice('');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const { data, error } = await supabase.rpc('set_owner_water_options', {
        p_restaurant: restaurantId, p_complimentary: draft.complimentary, p_bottled_item: draft.bottled_item_id,
      }).abortSignal(controller.signal);
      if (!active.current) return;
      if (error) throw error;
      const saved = readTableWater(data);
      if (saved.complimentary !== draft.complimentary || saved.bottled_item_id !== draft.bottled_item_id) throw new Error();
      setNotice('Table water settings saved.');
    } catch { if (active.current) setProblem('The save was not confirmed. Check the item is still available and retry.'); }
    finally { clearTimeout(timeout); savingRef.current = false; if (active.current) setSaving(false); }
  }

  return <section aria-label="Table water" className="space-y-3 rounded-xl border border-current/20 p-4">
    <h3 className="font-bold">Table water</h3>
    <p className="text-sm">Complimentary water goes to staff without a charge. For bottled water, select an existing priced menu item; its sizes, prices, and orders use the normal menu and checkout.</p>
    {phase === 'loading' && <p role="status">Loading table water settings…</p>}
    {phase === 'failed' && <p role="alert">Could not load table water settings.{' '}
      <button className={action} type="button" onClick={() => setAttempt(value => value + 1)}>Retry</button></p>}
    {phase === 'ready' && draft && <form className="space-y-3" onSubmit={event => void save(event)}>
      <fieldset disabled={saving} className="space-y-3">
        <legend className="sr-only">Water options for this restaurant</legend>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={draft.complimentary} onChange={event => { setNotice(''); setProblem(''); setDraft({ ...draft, complimentary: event.target.checked }); }} />
          Offer complimentary water on tables with service enabled
        </label>
        <label className="block text-sm">Paid bottled water item
          <select className={field} value={draft.bottled_item_id ?? ''}
            onChange={event => { setNotice(''); setProblem(''); setDraft({ ...draft, bottled_item_id: event.target.value || null }); }}>
            <option value="">No bottled-water shortcut</option>
            {missing && <option value={draft.bottled_item_id!} disabled>Previously selected item is unavailable</option>}
            {offered.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        {missing && <p className="text-sm">Select a currently available item or remove the shortcut.</p>}
        <button className={action} type="submit" disabled={Boolean(missing)}>{saving ? 'Saving…' : 'Save water settings'}</button>
      </fieldset>
    </form>}
    {notice && <p role="status">{notice}</p>}
    {problem && <p role="alert">{problem}</p>}
  </section>;
}
