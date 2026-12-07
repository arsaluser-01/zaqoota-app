import { parseExtraction, type ExtractedDish } from '../../supabase/functions/_shared/menuImport';

export function parseOwnerExtraction(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The extraction response could not be verified.');
  const response = value as Record<string, unknown>;
  if (!Object.prototype.hasOwnProperty.call(response, 'items') || Object.keys(response).some(key => key !== 'items' && key !== 'mocked') ||
      (Object.prototype.hasOwnProperty.call(response, 'mocked') && typeof response.mocked !== 'boolean')) {
    throw new Error('The extraction response could not be verified.');
  }
  // The provider schema remains strict. The Edge transport adds a mock flag
  // on fresh responses, and older cached responses contain only items.
  return { items: parseExtraction({ items: response.items }), mocked: response.mocked === true };
}

export function extractionReviewFlags(dish: Pick<ExtractedDish, 'name' | 'category' | 'currency' | 'warning'> & { price: string }, duplicate: boolean) {
  const flags: string[] = [];
  if (!dish.name.trim()) flags.push('Dish name is missing.');
  if (!dish.category?.trim()) flags.push('Category is missing.');
  if (!dish.price.trim()) flags.push('Price is missing or unclear.');
  else if (!/^\d+(\.\d{1,2})?$/.test(dish.price.trim()) || Number(dish.price) > 10000000) {
    flags.push('Enter a non-negative price with at most two decimals.');
  }
  if (dish.currency?.trim().toUpperCase() !== 'PKR') flags.push('Currency must be verified as PKR.');
  if (duplicate) flags.push('Possible duplicate name; existing dishes will not be replaced.');
  if (dish.warning) flags.push(dish.warning);
  return flags;
}

/** Explicitly synthetic examples used without reading or uploading a menu. */
export const extractionReviewDemo: ExtractedDish[] = [
  { category: 'Sample drinks', name: 'Sample mint drink', description: 'Example with a stated price.', price: 180, currency: 'PKR', dietary: null, warning: null },
  { category: 'Sample dishes', name: 'Sample rice bowl', description: null, price: null, currency: 'PKR', dietary: null, warning: 'Example warning: confirm the price against the source.' },
];
