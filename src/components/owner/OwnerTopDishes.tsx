import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ruleLimit, type RecommendationRule } from '../../lib/recommendations';
import { orderedTopDishRules, topDishSearch, type TopDishCandidate } from '../../lib/ownerTopDishes';

const button = 'min-h-11 rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] disabled:opacity-50';
const pageSize = 20;

export function OwnerTopDishes({ restaurantId, dishes, rules, enabled, onAdd, onRemove, onMove, onCreateDish, recentDishId }: {
  restaurantId: string;
  dishes: TopDishCandidate[];
  rules: RecommendationRule[];
  enabled: boolean;
  onAdd: (dishId: string) => void;
  onRemove: (dishId: string) => void;
  onMove: (dishId: string, direction: -1 | 1) => void;
  onCreateDish?: () => void;
  recentDishId?: string;
}) {
  const sectionId = useId();
  const pickerId = useId();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const searchRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const currentDishes = useMemo(() => new Map(dishes.filter(dish => dish.restaurant_id === restaurantId)
    .map(dish => [String(dish.id), dish])), [restaurantId, dishes]);
  const selected = orderedTopDishRules(rules);
  const atLimit = rules.length >= ruleLimit;
  const recent = recentDishId ? currentDishes.get(recentDishId) : undefined;
  const canAddRecent = recent && recent.is_available && !recent.is_archived &&
    !selected.some(({ rule }) => rule.to.id === String(recent.id));
  const matches = pickerOpen ? topDishSearch(restaurantId, dishes, rules, search) : [];
  useEffect(() => {
    if (pickerOpen) searchRef.current?.focus();
  }, [pickerOpen]);

  function togglePicker() {
    if (pickerOpen) {
      setPickerOpen(false);
      return;
    }
    setSearch('');
    setLimit(pageSize);
    setPickerOpen(true);
  }

  return <section className="space-y-3 rounded-2xl border border-current/20 p-4" aria-labelledby={sectionId}>
    <div className="space-y-1">
      <h3 id={sectionId} className="text-lg font-bold">Top Dishes</h3>
      <p className="text-sm">Choose existing menu dishes for your restaurant’s recommendation fallbacks. This is separate from diners’ personal favorites.</p>
      <p className="text-xs">Changes stay in this draft until you save recommendations.</p>
    </div>
    {!enabled && <p className="text-sm">Recommendations are off. Your selections will not appear for diners until you enable and save recommendations.</p>}
    {selected.length ? <ol className="divide-y divide-current/15">
      {selected.map(({ rule }, index) => {
        const id = rule.to.id;
        const dish = currentDishes.get(id);
        const name = dish?.name || 'Removed dish';
        return <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <div className="min-w-0 break-words text-sm">
            <strong>{index + 1}. {name}</strong>
            {dish && !dish.is_archived && !dish.is_available && <p className="text-xs">Unavailable · not shown to diners</p>}
            {(!dish || dish.is_archived) && <p className="text-xs">Removed or archived · remove this selection before saving</p>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={button} disabled={index === 0}
              aria-label={'Move ' + name + ' up'} onClick={() => onMove(id, -1)}>Up</button>
            <button type="button" className={button} disabled={index === selected.length - 1}
              aria-label={'Move ' + name + ' down'} onClick={() => onMove(id, 1)}>Down</button>
            <button type="button" className={button} aria-label={'Remove ' + name + ' from Top Dishes'} onClick={() => {
              onRemove(id);
              openerRef.current?.focus();
            }}>Remove</button>
          </div>
        </li>;
      })}
    </ol> : <p className="text-sm">No Top Dishes selected yet.</p>}
    <div className="flex flex-wrap gap-2">
      <button ref={openerRef} type="button" className={button} aria-expanded={pickerOpen} aria-controls={pickerOpen ? pickerId : undefined}
        onClick={togglePicker}>{pickerOpen ? 'Close dish search' : 'Add existing dish'}</button>
      {onCreateDish && <button type="button" className={button} onClick={onCreateDish}>Create new dish</button>}
    </div>
    {atLimit && <p className="text-sm">The {ruleLimit}-rule limit is reached. Remove a selection or an advanced rule before adding another.</p>}
    {canAddRecent && !atLimit && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-current/20 p-2">
      <p className="min-w-0 break-words text-sm"><strong>{recent.name}</strong> was added to your menu. Add it to Top Dishes too?</p>
      <button type="button" className={button} onClick={() => {
        onAdd(String(recent.id));
        openerRef.current?.focus();
      }}>Add new dish to Top Dishes</button>
    </div>}
    {pickerOpen && <div id={pickerId} className="space-y-2">
      <label className="block text-sm font-semibold">Search menu dishes
        <input ref={searchRef} type="search" value={search} className={button + ' mt-1 block w-full bg-transparent font-normal'}
          placeholder="Search by name in English or Urdu" onKeyDown={event => {
            if (event.key === 'Enter') event.preventDefault();
          }} onChange={event => {
            setSearch(event.target.value);
            setLimit(pageSize);
          }} />
      </label>
      <p role="status" className="text-xs">{matches.length ? matches.length + ' available matching dishes' : 'No available matching dishes left to add.'}</p>
      <ul className="max-h-64 divide-y divide-current/15 overflow-auto">
        {matches.slice(0, limit).map(dish => <li key={dish.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span className="min-w-0 break-words text-sm">{dish.name}
            {dish.name_ur && <> · <bdi lang="ur" dir="rtl">{dish.name_ur}</bdi></>}
          </span>
          <button type="button" className={button} disabled={atLimit} aria-label={'Add ' + dish.name + ' to Top Dishes'} onClick={() => {
            onAdd(String(dish.id));
            searchRef.current?.focus();
          }}>Add</button>
        </li>)}
      </ul>
      {matches.length > limit && <button type="button" className={button} onClick={() => setLimit(limit + pageSize)}>Show more dishes</button>}
    </div>}
  </section>;
}
