import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DishDetailsLoadState } from './DishDetailsLoader';

describe('dish-only chunk recovery', () => {
  it('uses the existing dialog title ID and always lets diners return to their menu while loading', () => {
    const rendered = renderToStaticMarkup(<DishDetailsLoadState failed={false} onClose={vi.fn()} />);
    expect(rendered).toContain('id="dish-details-title"');
    expect(rendered).toMatch(/role="status"[^>]*>Loading dish details/);
    expect(rendered).toMatch(/type="button"[^>]*data-dialog-close[^>]*>Back to menu<\/button>/);
    expect(rendered).not.toContain('Reload page');
  });

  it('offers closing and a safe same-page reload when the dish chunk cannot load', () => {
    const rendered = renderToStaticMarkup(<DishDetailsLoadState failed onClose={vi.fn()} />);
    expect(rendered).toContain('Dish details could not load');
    expect(rendered).toContain('role="alert"');
    expect(rendered).toContain('Back to menu');
    expect(rendered).toContain('Reload page');
  });
});
