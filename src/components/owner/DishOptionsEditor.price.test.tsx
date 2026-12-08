import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { validateDishOptionGroups } from '../../lib/dishOptions';
import type { DishOptionGroup } from '../../types/menu';
import { DishOptionsEditor, parseOptionPriceInput } from './DishOptionsEditor';

function groups(kind: 'size' | 'modifier', value: string): DishOptionGroup[] {
  const size = kind === 'size';
  const price = parseOptionPriceInput(value);
  return [{
    id: 'group', name: size ? 'Portion' : 'Extras', kind, required: size, min_select: size ? 1 : 0,
    max_select: 1, is_available: true, choices: [{
      id: 'choice', name: size ? 'Regular' : 'Dip', is_available: true,
      ...(size ? { price_override: price } : { price_adjustment: price }),
    }],
  }];
}

describe('owner size and add-on price input', () => {
  it.each(['size', 'modifier'] as const)('does not validate a blank %s price as free', kind => {
    const draft = groups(kind, '');
    expect(validateDishOptionGroups(draft)).toHaveLength(1);
    const html = renderToStaticMarkup(<DishOptionsEditor basePrice={250} groups={draft} onChange={() => {}} />);
    expect(html).toMatch(/<input[^>]*step="0.01"[^>]*value=""\/>/);
  });

  it.each(['size', 'modifier'] as const)('preserves explicit zero and decimal %s prices', kind => {
    const key = kind === 'size' ? 'price_override' : 'price_adjustment';
    expect(groups(kind, '0')[0].choices[0][key]).toBe(0);
    expect(groups(kind, '12.50')[0].choices[0][key]).toBe(12.5);
    expect(validateDishOptionGroups(groups(kind, '0'))).toEqual([]);
    expect(validateDishOptionGroups(groups(kind, '12.50'))).toEqual([]);
  });
});
