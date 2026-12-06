import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { MenuItem } from '../types/menu';
import { Recommendations } from './Recommendations';

vi.mock('../lib/supabase', () => ({ getPosterUrl: () => null }));

const item = { id: 'tea', name: 'Tea', name_ur: '  چائے  ', price: 42 } as MenuItem;
const props = {
  title: 'Goes well with',
  suggestions: [{ kind: 'dish' as const, item }],
  onAdd: vi.fn(),
  onUpdate: vi.fn(),
};

it('shows the Urdu dish name, screen-reader language and unchanged price', () => {
  const html = renderToStaticMarkup(<Recommendations {...props} language="ur" />);
  expect(html).toContain('dir="rtl" lang="ur">چائے');
  expect(html).toContain('Add چائے to order preview');
  expect(html).toContain('Rs 42');
});

it('keeps the original name when Urdu is off or no translation exists', () => {
  expect(renderToStaticMarkup(<Recommendations {...props} />)).not.toContain('چائے');
  const suggestions = [{ kind: 'dish' as const, item: { ...item, name_ur: ' ' } }];
  const html = renderToStaticMarkup(<Recommendations {...props} suggestions={suggestions} language="ur" />);
  expect(html).toContain('dir="auto">Tea');
  expect(html).not.toContain('lang="ur"');
});
