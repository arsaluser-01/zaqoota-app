import { describe, expect, it } from 'vitest';
import { mergeStaffDraftLine, preferredStaffDraftTable, staffDraftLineKey, staffOptionChoiceDisabled, validStaffOptionSelections } from './staffOrders';
import { resolveDishOptionPrice } from './dishOptions';
import type { DishOptionGroup } from '../types/menu';

const groups: DishOptionGroup[] = [
  { id: 'size', name: 'Portion', kind: 'size', required: true, min_select: 1, max_select: 1, is_available: true,
    choices: [{ id: 'half', name: 'Half', is_available: true, price_override: 500 }, { id: 'full', name: 'Full', is_available: true, price_override: 900 }] },
  { id: 'extras', name: 'Extras', kind: 'modifier', required: false, min_select: 0, max_select: 2, is_available: true,
    choices: [{ id: 'cheese', name: 'Cheese', is_available: true, price_adjustment: 80 }, { id: 'off-menu', name: 'Unavailable', is_available: false, price_adjustment: 0 }] },
];

describe('staff assisted order option selection', () => {
  it('requires a valid size and accepts optional extras', () => {
    expect(validStaffOptionSelections(groups, {})).toBe(false);
    expect(validStaffOptionSelections(groups, { size: ['half'] })).toBe(true);
    expect(validStaffOptionSelections(groups, { size: ['full'], extras: ['cheese'] })).toBe(true);
  });

  it('matches guest ordering when a previously required option group is disabled', () => {
    const disabled = [{ ...groups[0], is_available: false }, groups[1]];
    expect(validStaffOptionSelections(disabled, {})).toBe(true);
    expect(validStaffOptionSelections(disabled, { size: [], extras: ['cheese'] })).toBe(true);
    expect(validStaffOptionSelections(disabled, { size: ['half'] })).toBe(false);
    expect(resolveDishOptionPrice(600, disabled, {})).toMatchObject({ unitPrice: 600, selectedOptions: [] });
    expect(resolveDishOptionPrice(600, disabled, { extras: ['cheese'] }).unitPrice).toBe(680);
    expect(() => resolveDishOptionPrice(600, disabled, { size: ['half'] })).toThrow('An option is no longer available.');
  });

  it('rejects unavailable, duplicate and out-of-range selections', () => {
    expect(validStaffOptionSelections(groups, { size: ['half'], extras: ['off-menu'] })).toBe(false);
    expect(validStaffOptionSelections(groups, { size: ['half', 'full'] })).toBe(false);
    expect(validStaffOptionSelections(groups, { size: ['half'], extras: ['cheese', 'cheese'] })).toBe(false);
    expect(validStaffOptionSelections(groups, { size: ['half'], unknown: ['x'] })).toBe(false);
  });
});

describe('staff option controls', () => {
  it('lets staff replace a selected portion without enabling additional checkboxes at the limit', () => {
    expect(staffOptionChoiceDisabled(1, 1, false)).toBe(false);
    expect(staffOptionChoiceDisabled(2, 2, false)).toBe(true);
    expect(staffOptionChoiceDisabled(2, 2, true)).toBe(false);
    expect(staffOptionChoiceDisabled(2, 1, false)).toBe(false);
  });
  it('allows no selection only when the group minimum permits it', () => {
    const optionalSize = { ...groups[0], required: false, min_select: 0 };
    expect(validStaffOptionSelections([optionalSize], {})).toBe(true);
    expect(validStaffOptionSelections([groups[0]], {})).toBe(false);
  });
});

describe('staff assisted order line identity', () => {
  it('combines equivalent selections regardless of group or extra click order', () => {
    const first = { size: ['full'], extras: ['cheese', 'olives'] };
    const second = { extras: ['olives', 'cheese'], size: ['full'], sauce: [] };
    expect(staffDraftLineKey('pizza', 'dish', first)).toBe(staffDraftLineKey('pizza', 'dish', second));
    expect(second.extras).toEqual(['olives', 'cheese']);
  });

  it('keeps different choices, products and line types separate', () => {
    const key = staffDraftLineKey('pizza', 'dish', { size: ['full'] });
    expect(key).not.toBe(staffDraftLineKey('pizza', 'dish', { size: ['half'] }));
    expect(key).not.toBe(staffDraftLineKey('pizza', 'dish', { size: ['full'], extras: ['cheese'] }));
    expect(key).not.toBe(staffDraftLineKey('other', 'dish', { size: ['full'] }));
    expect(staffDraftLineKey('pizza', 'dish', {})).not.toBe(staffDraftLineKey('pizza', 'bundle', {}));
  });
});

describe('staff draft row merging', () => {
  const line = { id: 'dish', type: 'dish' as const, quantity: 1, selections: { extras: ['a', 'b'] }, preparationNote: 'No chilli' };
  it('merges the same choices in either order into one row without replacing its note', () => {
    const first = mergeStaffDraftLine([], line);
    const second = mergeStaffDraftLine(first!, { ...line, selections: { extras: ['b', 'a'] }, preparationNote: '' });
    expect(second).toEqual([{ ...line, quantity: 2 }]);
    expect(first).toEqual([line]);
  });
  it('rejects a whole addition above twenty without changing the existing line or note', () => {
    const draft = [{ ...line, quantity: 19 }];
    const added = { ...line, quantity: 2, selections: { extras: ['b', 'a'] } };
    expect(mergeStaffDraftLine(draft, added)).toBeNull();
    expect(draft).toEqual([{ ...line, quantity: 19 }]);
    expect(mergeStaffDraftLine(draft, { ...added, quantity: 1 })).toEqual([{ ...line, quantity: 20 }]);
  });

  it('retains a separate row for truly different extras', () => {
    const other = { ...line, selections: { extras: ['b'] } };
    expect(mergeStaffDraftLine([line], other)).toEqual([line, other]);
  });
});

describe('staff draft table preference', () => {
  it('never applies a preferred table while a draft or submission is locked', () => {
    expect(preferredStaffDraftTable(['1', '2'], '1', '2', true)).toBe('1');
  });

  it('allows an assigned preferred table only when unlocked', () => {
    expect(preferredStaffDraftTable(['1', '2'], '1', '2', false)).toBe('2');
    expect(preferredStaffDraftTable(['1', '2'], '1', '3', false)).toBe('1');
  });
});
