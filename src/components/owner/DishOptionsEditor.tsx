import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { DishOptionGroup } from '../../types/menu';

interface DishOptionsEditorProps {
  groups: DishOptionGroup[];
  basePrice: number;
  disabled?: boolean;
  onChange: (groups: DishOptionGroup[]) => void;
}

const makeId = () => globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, token => {
  const random = Math.random() * 16 | 0;
  return (token === 'x' ? random : (random & 0x3 | 0x8)).toString(16);
});
const fieldClass = 'w-full min-h-10 rounded-xl border border-paper-border bg-paper-base px-3 py-2 text-sm dark:border-night-border dark:bg-night-subtle';

// An empty field is an unfinished price, not a deliberate free option.
export function parseOptionPriceInput(value: string): number | undefined {
  return value.trim() === '' ? undefined : Number(value);
}

export const DishOptionsEditor: React.FC<DishOptionsEditorProps> = ({ groups, basePrice, disabled = false, onChange }) => {
  const replaceGroup = (id: string, patch: Partial<DishOptionGroup>) => onChange(groups.map(group => group.id === id ? { ...group, ...patch } : group));
  const replaceChoice = (group: DishOptionGroup, id: string, patch: Partial<DishOptionGroup['choices'][number]>) =>
    replaceGroup(group.id, { choices: group.choices.map(choice => choice.id === id ? { ...choice, ...patch } : choice) });
  const addGroup = (kind: 'size' | 'modifier') => {
    if (groups.length >= 12) return;
    const choiceId = makeId();
    onChange([...groups, {
      id: makeId(), name: kind === 'size' ? 'Portion' : 'Extras', kind,
      required: kind === 'size', min_select: kind === 'size' ? 1 : 0, max_select: 1, is_available: true,
      choices: [{ id: choiceId, name: kind === 'size' ? 'Regular' : 'Extra', is_available: true,
        ...(kind === 'size' ? { price_override: basePrice } : { price_adjustment: 0 }) }],
    }]);
  };
  const addChoice = (group: DishOptionGroup) => {
    if (group.choices.length >= 24) return;
    const choice = { id: makeId(), name: '', is_available: true,
      ...(group.kind === 'size' ? { price_override: basePrice } : { price_adjustment: 0 }) };
    replaceGroup(group.id, { choices: [...group.choices, choice], max_select: group.kind === 'size' ? 1 : Math.min(group.choices.length + 1, group.max_select + 1) });
  };

  return (
    <section aria-labelledby="dish-order-options-title" className="space-y-3 rounded-2xl border border-paper-border p-4 dark:border-night-border">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="dish-order-options-title" className="text-sm font-bold">Sizes and extras</h3>
          <p className="mt-1 text-xs text-ink-muted dark:text-cream-muted">Optional choices for the same dish. Prices are checked again when a table order is sent.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={disabled || groups.length >= 12} onClick={() => addGroup('size')} className="min-h-10 rounded-xl border px-3 text-xs font-semibold disabled:opacity-50">Add size</button>
          <button type="button" disabled={disabled || groups.length >= 12} onClick={() => addGroup('modifier')} className="min-h-10 rounded-xl border px-3 text-xs font-semibold disabled:opacity-50">Add extras</button>
        </div>
      </div>
      {!groups.length && <p className="rounded-xl bg-[#F6F7F5] p-3 text-xs text-ink-muted dark:bg-night-subtle dark:text-cream-muted">No size or extra choices. The dish keeps its current base price.</p>}
      {groups.map(group => (
        <fieldset key={group.id} className="space-y-3 rounded-xl bg-[#F6F7F5] p-3 dark:bg-[#202720]">
          <legend className="sr-only">{group.kind === 'size' ? 'Size group' : 'Modifier group'}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <label className="space-y-1 text-xs font-semibold">Group name
              <input className={fieldClass} maxLength={80} value={group.name} disabled={disabled} onChange={e => replaceGroup(group.id, { name: e.target.value })} />
            </label>
            <label className="space-y-1 text-xs font-semibold">Urdu name
              <input className={fieldClass} lang="ur" dir="rtl" maxLength={120} value={group.name_ur ?? ''} disabled={disabled} onChange={e => replaceGroup(group.id, { name_ur: e.target.value })} />
            </label>
            <button type="button" aria-label={`Remove ${group.name || 'option group'}`} disabled={disabled} onClick={() => onChange(groups.filter(item => item.id !== group.id))} className="min-h-10 rounded-xl px-3 text-rose-600 sm:self-end"><Trash2 className="mx-auto h-4 w-4" /></button>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="rounded-full bg-white px-3 py-1 font-semibold dark:bg-[#29332B]">{group.kind === 'size' ? 'Required size' : 'Extras'}</span>
            {group.kind === 'modifier' && <>
              <label className="inline-flex min-h-10 items-center gap-2"><input type="checkbox" checked={group.required} disabled={disabled} onChange={e => replaceGroup(group.id, { required: e.target.checked, min_select: e.target.checked ? 1 : 0 })} /> Required</label>
              <label className="inline-flex items-center gap-2">Max choices
                <input aria-label={`Maximum choices for ${group.name}`} className="w-16 rounded-lg border bg-white px-2 py-2 dark:bg-night-subtle" type="number" min={1} max={group.choices.length} value={group.max_select} disabled={disabled} onChange={e => replaceGroup(group.id, { max_select: Math.max(1, Math.min(group.choices.length, Number(e.target.value) || 1)) })} />
              </label>
            </>}
            <label className="inline-flex min-h-10 items-center gap-2"><input type="checkbox" checked={group.is_available} disabled={disabled} onChange={e => replaceGroup(group.id, { is_available: e.target.checked })} /> Available to customers</label>
          </div>
          <div className="space-y-2">
            {group.choices.map((choice, index) => (
              <div key={choice.id} className="grid grid-cols-1 items-end gap-2 rounded-xl border border-paper-border bg-white p-2 dark:border-night-border dark:bg-night-panel sm:grid-cols-[1fr_1fr_9rem_auto]">
                <label className="space-y-1 text-[11px] font-semibold">Choice {index + 1}
                  <input className={fieldClass} maxLength={80} value={choice.name} disabled={disabled} onChange={e => replaceChoice(group, choice.id, { name: e.target.value })} />
                </label>
                <label className="space-y-1 text-[11px] font-semibold">Urdu choice
                  <input className={fieldClass} lang="ur" dir="rtl" maxLength={120} value={choice.name_ur ?? ''} disabled={disabled} onChange={e => replaceChoice(group, choice.id, { name_ur: e.target.value })} />
                </label>
                <label className="space-y-1 text-[11px] font-semibold">{group.kind === 'size' ? 'Price (full price)' : 'Add-on price'}
                  <input className={fieldClass} type="number" min="0" step="0.01" value={(group.kind === 'size' ? choice.price_override : choice.price_adjustment) ?? ''} disabled={disabled} onChange={e => {
                    const price = parseOptionPriceInput(e.currentTarget.value);
                    replaceChoice(group, choice.id, group.kind === 'size' ? { price_override: price } : { price_adjustment: price });
                  }} />
                </label>
                <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-center">
                  <label className="inline-flex min-h-10 items-center gap-2 text-[11px]"><input type="checkbox" checked={choice.is_available} disabled={disabled} onChange={e => replaceChoice(group, choice.id, { is_available: e.target.checked })} /> Available</label>
                  <button type="button" aria-label={`Remove ${choice.name || `choice ${index + 1}`}`} disabled={disabled || group.choices.length <= 1} onClick={() => replaceGroup(group.id, { choices: group.choices.filter(item => item.id !== choice.id), max_select: Math.max(1, Math.min(group.max_select, group.choices.length - 1)), min_select: group.required ? 1 : 0 })} className="p-2 text-rose-600 disabled:opacity-40"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            ))}
          </div>
          <button type="button" disabled={disabled || group.choices.length >= 24} onClick={() => addChoice(group)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-semibold disabled:opacity-50"><Plus className="h-4 w-4" /> Add choice</button>
        </fieldset>
      ))}
    </section>
  );
};
