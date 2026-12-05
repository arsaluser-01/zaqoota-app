import type { DishOptionGroup, DishOptionSelections } from '../types/menu';

/** A draft line is identified by its product and unordered set of selected options. */
export function staffDraftLineKey(id: string, type: 'dish' | 'bundle', selections: DishOptionSelections): string {
  const options = Object.keys(selections).sort()
    .filter(groupId => selections[groupId].length > 0)
    .map(groupId => [groupId, [...selections[groupId]].sort()]);
  return JSON.stringify([type, id, options]);
}

type StaffDraftIdentity = {
  id: string;
  type: 'dish' | 'bundle';
  selections: DishOptionSelections;
  quantity: number;
};

/** A preferred table is a starting point, never a destination change for an existing draft. */
export function preferredStaffDraftTable(tables: string[], current: string, preferred: string, locked: boolean): string {
  return !locked && tables.includes(preferred) ? preferred : current;
}

/** Central ordering allows one row per configuration, sharing its first preparation note. */
export function mergeStaffDraftLine<T extends StaffDraftIdentity>(lines: T[], added: T): T[] | null {
  const key = staffDraftLineKey(added.id, added.type, added.selections);
  const index = lines.findIndex(line => staffDraftLineKey(line.id, line.type, line.selections) === key);
  const quantity = (lines[index]?.quantity ?? 0) + added.quantity;
  if (quantity > 20) return null;
  if (index < 0) return [...lines, added];
  return lines.map((line, position) => position === index
    ? { ...line, quantity }
    : line);
}

/** A single-choice radio replaces the previous choice; a full checkbox group cannot add another. */
export function staffOptionChoiceDisabled(max: number, selectionCount: number, selected: boolean): boolean {
  return max !== 1 && !selected && selectionCount >= max;
}

export function validStaffOptionSelections(
  groups: DishOptionGroup[],
  selections: DishOptionSelections,
): boolean {
  const groupIds = new Set(groups.map(group => group.id));
  if (Object.keys(selections).some(id => !groupIds.has(id))) return false;

  return groups.every(group => {
    const ids = selections[group.id] ?? [];
    if (!group.is_available) return ids.length === 0;
    if (ids.length < group.min_select || ids.length > group.max_select) return false;
    if (new Set(ids).size !== ids.length) return false;
    const available = new Set(group.choices.filter(choice => choice.is_available).map(choice => choice.id));
    return ids.every(id => available.has(id));
  });
}
