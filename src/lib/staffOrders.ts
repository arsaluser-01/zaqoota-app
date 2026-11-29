import type { DishOptionGroup, DishOptionSelections } from '../types/menu';

export function validStaffOptionSelections(
  groups: DishOptionGroup[],
  selections: DishOptionSelections,
): boolean {
  const groupIds = new Set(groups.map(group => group.id));
  if (Object.keys(selections).some(id => !groupIds.has(id))) return false;

  return groups.every(group => {
    const ids = selections[group.id] ?? [];
    if (!group.is_available) return ids.length === 0 && !group.required;
    if (ids.length < group.min_select || ids.length > group.max_select) return false;
    if (new Set(ids).size !== ids.length) return false;
    const available = new Set(group.choices.filter(choice => choice.is_available).map(choice => choice.id));
    return ids.every(id => available.has(id));
  });
}
