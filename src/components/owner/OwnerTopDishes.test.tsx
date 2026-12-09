import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { OwnerTopDishes } from './OwnerTopDishes';
import type { RecommendationRule } from '../../lib/recommendations';

const rules: RecommendationRule[] = [
  { from: null, to: { kind: 'dish', id: 'tea' }, priority: 1 },
  { from: null, to: { kind: 'dish', id: 'archived' }, priority: 2 },
];
const dishes = [
  { restaurant_id: 'r', id: 'tea', name: 'Tea', is_available: true },
  { restaurant_id: 'r', id: 'archived', name: 'Archived dish', is_available: false, is_archived: true },
  { restaurant_id: 'r', id: 'new', name: 'New dish', is_available: true },
  { restaurant_id: 'other', id: 'foreign', name: 'Other restaurant’s dish', is_available: true },
];
const baseProps = { restaurantId: 'r', dishes, rules, enabled: true,
  onAdd: vi.fn(), onRemove: vi.fn(), onMove: vi.fn(), onCreateDish: vi.fn() };

describe('Owner Top Dishes UI', () => {
  it('makes selection and dish creation distinct non-submit controls with association-specific removal', () => {
    const html = renderToStaticMarkup(<OwnerTopDishes {...baseProps} />);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Add existing dish<\/button>/);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Create new dish<\/button>/);
    expect(html).toContain('Remove Tea from Top Dishes');
    expect(html).toContain('Removed or archived');
    expect(html).not.toContain('Other restaurant');
  });

  it('offers explicit addition only for a newly saved eligible, unselected dish in this restaurant', () => {
    expect(renderToStaticMarkup(<OwnerTopDishes {...baseProps} recentDishId="new" />)).toContain('Add new dish to Top Dishes');
    for (const ignored of ['tea', 'archived', 'foreign', 'unknown']) {
      expect(renderToStaticMarkup(<OwnerTopDishes {...baseProps} recentDishId={ignored} />)).not.toContain('Add new dish to Top Dishes');
    }
    expect(baseProps.onAdd).not.toHaveBeenCalled();
  });

  it('leaves rank-boundary actions disabled and keeps reversal available on the same dish', () => {
    const html = renderToStaticMarkup(<OwnerTopDishes {...baseProps} />);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Move Tea up"/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Move Archived dish down"/);
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*aria-label="Move (Tea down|Archived dish up)"/);
  });
});
