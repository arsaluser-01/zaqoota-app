import type { DishOptionGroup, DishOptionSelections, OfferPresentation, SelectedDishOption } from '../types/menu';

export type DishDiscountRule = number | { kind: 'percent' | 'fixed'; amount: number };
export function dishDiscountRule(offer: OfferPresentation | null | undefined, currentPrice: number): DishDiscountRule {
  if (!offer) return 1;
  if ((offer.kind === 'percent' || offer.kind === 'fixed') && Number.isFinite(offer.amount)) {
    return { kind: offer.kind, amount: Number(offer.amount) };
  }
  return offer.original > 0 ? currentPrice / offer.original : 1;
}

export function discountedDishBasePrice(basePrice: number, discount: DishDiscountRule): number {
  const discounted = typeof discount === 'number'
    ? basePrice * discount
    : discount.kind === 'percent' ? basePrice * (100 - discount.amount) / 100 : Math.max(0, basePrice - discount.amount);
  return Math.round(discounted * 100) / 100;
}

export function validateDishOptionGroups(groups: DishOptionGroup[]): string[] {
  const errors: string[] = [];
  if (!Array.isArray(groups) || groups.length > 12) return ['Use no more than 12 option groups.'];
  const groupIds = new Set<string>();
  const choiceIds = new Set<string>();
  let sizeGroupCount = 0;
  for (const group of groups) {
    if (!group.id || groupIds.has(group.id)) errors.push('Each option group needs a unique identifier.');
    groupIds.add(group.id);
    if (!group.name.trim() || group.name.trim().length > 80) errors.push('Option group names must be 1–80 characters.');
    if (!['size', 'modifier'].includes(group.kind)) errors.push('Choose a valid option group type.');
    if (group.kind === 'size' && ++sizeGroupCount > 1) errors.push('A dish can have one size group.');
    if (group.name_ur && group.name_ur.length > 120) errors.push('Urdu group names must be 120 characters or fewer.');
    if (!Array.isArray(group.choices) || group.choices.length < 1 || group.choices.length > 24) {
      errors.push(`${group.name || 'Each group'} needs 1–24 choices.`);
      continue;
    }
    if (!Number.isInteger(group.min_select) || !Number.isInteger(group.max_select) ||
        group.min_select < 0 || group.max_select < 1 || group.min_select > group.max_select ||
        group.max_select > group.choices.length || group.required !== (group.min_select > 0)) {
      errors.push(`${group.name || 'Each group'} has invalid selection limits.`);
    }
    if (group.kind === 'size' && (!group.required || group.min_select !== 1 || group.max_select !== 1)) {
      errors.push(`${group.name || 'Size groups'} must require exactly one size.`);
    }
    if (group.is_available && group.choices.filter(choice => choice.is_available).length < group.min_select) {
      errors.push(`${group.name || 'Each group'} needs enough available choices to satisfy its minimum.`);
    }
    for (const choice of group.choices) {
      if (!choice.id || choiceIds.has(choice.id)) errors.push('Each choice needs a unique identifier.');
      choiceIds.add(choice.id);
      if (!choice.name.trim() || choice.name.trim().length > 80) errors.push('Choice names must be 1–80 characters.');
      if (choice.name_ur && choice.name_ur.length > 120) errors.push('Urdu choice names must be 120 characters or fewer.');
      if (group.kind === 'size') {
        if (!Number.isFinite(choice.price_override) || Number(choice.price_override) < 0 || Number(choice.price_override) > 10000000 || Math.round(Number(choice.price_override) * 100) !== Number(choice.price_override) * 100) errors.push(`${choice.name || 'Size'} needs a valid price.`);
      } else if (!Number.isFinite(choice.price_adjustment) || Number(choice.price_adjustment) < 0 || Number(choice.price_adjustment) > 10000000 || Math.round(Number(choice.price_adjustment) * 100) !== Number(choice.price_adjustment) * 100) {
        errors.push(`${choice.name || 'Modifier'} needs a valid add-on price.`);
      }
    }
  }
  return [...new Set(errors)];
}

export function resolveDishOptionPrice(
  basePrice: number,
  groups: DishOptionGroup[] = [],
  selections: DishOptionSelections = {},
  discount: DishDiscountRule = 1,
): { unitPrice: number; originalUnitPrice: number; selectedOptions: SelectedDishOption[] } {
  const configErrors = validateDishOptionGroups(groups);
  if (configErrors.length) throw new Error('Dish options need owner review.');
  let selectedBase = basePrice;
  let modifierTotal = 0;
  const selectedOptions: SelectedDishOption[] = [];
  const knownGroups = new Set(groups.map(group => group.id));
  if (Object.keys(selections).some(id => !knownGroups.has(id))) throw new Error('An option is no longer available.');
  if (groups.some(group => !group.is_available && (selections[group.id]?.length ?? 0) > 0)) throw new Error('An option is no longer available.');

  for (const group of groups.filter(item => item.is_available)) {
    const ids = selections[group.id] ?? [];
    if (!Array.isArray(ids) || new Set(ids).size !== ids.length || ids.length < group.min_select || ids.length > group.max_select) {
      throw new Error(`Choose ${group.name} before continuing.`);
    }
    for (const id of ids) {
      const choice = group.choices.find(item => item.id === id && item.is_available);
      if (!choice) throw new Error('An option is no longer available.');
      if (group.kind === 'size') selectedBase = Number(choice.price_override);
      else modifierTotal += Number(choice.price_adjustment);
      selectedOptions.push({
        group_id: group.id,
        group_name: group.name,
        choice_id: choice.id,
        choice_name: choice.name,
        price_override: choice.price_override,
        price_adjustment: choice.price_adjustment ?? 0,
      });
    }
  }
  const discountedBase = discountedDishBasePrice(selectedBase, discount);
  const unitPrice = Math.round((discountedBase + modifierTotal) * 100) / 100;
  if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error('This option price is unavailable.');
  return { unitPrice, originalUnitPrice: Math.round((selectedBase + modifierTotal) * 100) / 100, selectedOptions };
}

export function optionSelectionKey(selections: DishOptionSelections = {}): string {
  return Object.keys(selections).sort().map(groupId => `${groupId}:${[...selections[groupId]].sort().join(',')}`).join('|');
}

export function cartLineKey(itemId: string | number, selections?: DishOptionSelections): string {
  const key = selections ? optionSelectionKey(selections) : '';
  return key ? `${String(itemId)}::${key}` : String(itemId);
}
