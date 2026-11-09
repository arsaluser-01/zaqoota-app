import { describe, expect, it } from 'vitest';
import { ingredientEntries } from './ingredients';
describe('customer ingredient entries', () => {
  it('keeps array ordering and commas within descriptions', () => {
    expect(ingredientEntries(['Double patties (crisp-edged, juicy)', 'Cheese', '  ', 'House aioli, special white sauce']))
      .toEqual(['Double patties (crisp-edged, juicy)', 'Cheese', 'House aioli, special white sauce']);
  });
  it('splits legacy multiline text at line endings only', () => {
    expect(ingredientEntries('Rice, chicken\r\nWhole spices\n\nYogurt\rMint')).toEqual(['Rice, chicken', 'Whole spices', 'Yogurt', 'Mint']);
  });
  it('preserves an ambiguous single-line description as one entry', () => {
    expect(ingredientEntries('Base: rice, chicken; garnish: onions, mint')).toEqual(['Base: rice, chicken; garnish: onions, mint']);
  });
  it('omits absent and blank values', () => {
    for (const value of [null, undefined, '', '  \r\n ', []]) expect(ingredientEntries(value)).toEqual([]);
  });
});
