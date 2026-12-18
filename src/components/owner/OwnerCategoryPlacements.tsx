import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { MenuCategoryPlacement } from '../../types/menu';
import type { OwnerMenuItem } from '../../types/owner';

export function useOwnerCategoryPlacements(restaurantId: string | null) {
  const [result, setResult] = useState<{ restaurantId: string; links: MenuCategoryPlacement[] | null }>();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!restaurantId) return;
    const client = supabase;
    const controller = new AbortController();
    const apply = (links: MenuCategoryPlacement[] | null) => {
      if (!controller.signal.aborted) setResult({ restaurantId, links });
    };
    if (!client) { apply(null); return; }
    void (async () => {
      try {
        const { data, error } = await client.rpc('foodlantern_owner_category_placements', { p_restaurant: restaurantId }).abortSignal(controller.signal);
        apply(!error && Array.isArray(data) && data.every(row => typeof row?.category_id === 'string' && typeof row.item_id === 'string') ? data : null);
      } catch { apply(null); }
    })();
    return () => controller.abort();
  }, [restaurantId, revision]);
  return {
    links: result?.restaurantId === restaurantId ? result?.links : undefined,
    reload: () => { setResult(undefined); setRevision(v => v + 1); },
    applyChange(category: string, item: string, added: boolean) {
      setResult(previous => {
        if (previous?.restaurantId !== restaurantId || !previous?.links) return previous;
        const rest = previous.links.filter(row => row.category_id !== category || row.item_id !== item);
        return { ...previous, links: added ? [...rest, { category_id: category, item_id: item }] : rest };
      });
    },
  };
}

export type OwnerDishStatusFilter = 'active' | 'archived' | 'all';

export function matchesOwnerDishStatus(dish: Pick<OwnerMenuItem, 'is_archived'>, filter: OwnerDishStatusFilter) {
  return filter === 'all' || Boolean(dish.is_archived) === (filter === 'archived');
}

export function matchesOwnerDishSearch(dish: Pick<OwnerMenuItem, 'name' | 'name_ur' | 'description' | 'description_ur' | 'ingredients'>, search = '') {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  const ingredients = Array.isArray(dish.ingredients) ? dish.ingredients : [dish.ingredients];
  return [dish.name, dish.name_ur, dish.description, dish.description_ur, ...ingredients]
    .some(value => typeof value === 'string' && value.toLowerCase().includes(needle));
}

const control = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-current/25 px-2.5 py-1.5 text-xs font-bold hover:bg-current/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] disabled:opacity-50';

export function OwnerCategoryPlacements({ restaurantId, category, menu, links, retry, applyChange, searchFilter, statusFilter = 'all', open }: {
  restaurantId: string; category: { id: string | number; name: string }; menu: OwnerMenuItem[];
  open: boolean; links: MenuCategoryPlacement[] | null | undefined; retry: () => void;
  applyChange: (category: string, item: string, added: boolean) => void; searchFilter?: string; statusFilter?: OwnerDishStatusFilter;
}) {
  const categoryId = String(category.id);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(15);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const write = useRef(false);
  const focus = useRef<HTMLInputElement>(null);
  const panelId = 'category-placements-' + categoryId;
  useEffect(() => {
    if (open) focus.current?.focus();
    else { setMessage(''); setQuery(''); setLimit(15); }
  }, [open]);
  const linked = new Set((links ?? []).filter(link => link.category_id === categoryId).map(link => link.item_id));
  const scoped = menu.filter(dish => dish.restaurant_id === restaurantId && String(dish.category_id) !== categoryId);
  const shown = scoped.filter(dish => matchesOwnerDishStatus(dish, statusFilter) && linked.has(String(dish.id)) && matchesOwnerDishSearch(dish, searchFilter));
  const needle = query.trim().toLowerCase();
  const available = open && links ? scoped.filter(dish => !dish.is_archived && !linked.has(String(dish.id)) &&
    matchesOwnerDishSearch(dish, needle)) : [];
  async function change(dish: OwnerMenuItem, add: boolean) {
    if (write.current || !supabase || !links || dish.restaurant_id !== restaurantId) return;
    write.current = true;
    setBusy(true);
    setMessage('');
    const id = String(dish.id);
    try {
      const { data, error } = await supabase.rpc('foodlantern_set_category_placement', {
        p_restaurant: restaurantId, p_category: categoryId, p_item: id, p_add: add,
      });
      if (error || data?.category_id !== categoryId || data?.item_id !== id || data?.added !== add) {
        setMessage('Could not confirm the change. Refresh the placements and try again.');
        return;
      }
      applyChange(categoryId,id,add);
      setMessage(add ? `${dish.name} added to ${category.name}.` : `${dish.name} removed from ${category.name}. The original dish is unchanged.`);
    } catch { setMessage('Could not confirm the change. Refresh the placements and try again.'); }
    finally { write.current = false; setBusy(false); }
  }
  return <div className={open || shown.length > 0 ? 'mb-4 space-y-2' : undefined}>
    {shown.length > 0 && <ul aria-label={`Dishes also shown in ${category.name}`} className="mt-2 divide-y divide-current/15">
      {shown.map(dish => <li key={dish.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
        <strong className="min-w-0 break-words">{dish.name}</strong>
        <span className="text-xs">{dish.is_archived ? 'Archived' : !dish.is_available ? 'Unavailable' : 'Also listed here'}</span>
        {open && <button type="button" disabled={busy} className={control + ' ms-auto'} aria-label={`Remove ${dish.name} from ${category.name} only`}
          onClick={() => { focus.current?.focus(); void change(dish,false); }}>Remove from category</button>}
      </li>)}
    </ul>}
    {message && <p role="status" className="mt-2 text-xs">{message}</p>}
    <div id={panelId} hidden={!open} className="mt-2 space-y-2">
      <p className="text-xs">Show an existing dish here as well. Its original category, price and options stay the same.</p>
      {links === undefined ? <p role="status">Loading category placements…</p> : links === null ? <div className="space-y-2">
        <p role="status">Could not load category placements.</p>
        <button type="button" className={control} onClick={retry}>Reload placements</button>
      </div> : <>
        <label className="block text-xs font-bold">Search existing dishes
          <input ref={focus} type="search" value={query} onChange={event => { setQuery(event.target.value); setLimit(15); }}
            className="mt-1 min-h-11 w-full rounded-xl border border-current/25 px-3 font-normal" />
        </label>
        {available.length ? <ul className="max-h-64 divide-y divide-current/15 overflow-auto">{available.slice(0,limit).map(dish =>
          <li key={dish.id} className="flex flex-wrap items-center gap-2 py-1 text-sm">
            <span className="min-w-0 break-words">{dish.name}{dish.name_ur && <> · <bdi dir="rtl" lang="ur">{dish.name_ur}</bdi></>}</span>
            <button type="button" disabled={busy} className={control + ' ms-auto'} aria-label={`Add ${dish.name} to ${category.name}`}
              onClick={() => { focus.current?.focus(); void change(dish,true); }}>Add</button>
          </li>)}</ul> : <p className="text-xs">No matching dishes left to add.</p>}
        {available.length > limit && <button type="button" className={control} onClick={() => setLimit(v => v+15)}>Show more dishes</button>}
      </>}
    </div>
  </div>;
}
