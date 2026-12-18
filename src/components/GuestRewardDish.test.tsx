import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { GuestRewardDish, parseGuestRewardOffer } from './GuestRewardDish';

vi.mock('../lib/supabase', () => ({ supabase: null }));
const props = { code: 'fixture', credential: 'synthetic', open: true, onQueued: () => {} };

it('shows eligible diners without a table the table QR instruction, not a reward QR', () => {
  const html = renderToStaticMarkup(<GuestRewardDish {...props} eligible />);
  expect(html).toContain('Scan your table');
  expect(html).not.toContain('Send free dish to kitchen');
  expect(html).not.toContain('<select');
});

it('does not show a reward selector for an insufficient card', () => {
  expect(renderToStaticMarkup(<GuestRewardDish {...props} table="1" eligible={false} />)).toBe('');
});

it('parses current valid dish options without accepting malformed prices or identifiers', () => {
  const dish = { id: '34eced0a-a5d5-41f2-9916-09dd4d34236d', name: 'Brownie' };
  expect(parseGuestRewardOffer({ target: 5, balance: 5, options: [dish, { id: 'bad', name: 'Pizza' }] }))
    .toEqual({ balance: 5, target: 5, options: [dish] });
  expect(() => parseGuestRewardOffer({ target: 0, balance: 5, options: [dish] })).toThrow();
});
