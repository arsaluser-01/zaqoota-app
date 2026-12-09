import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import LoyaltyCodeCard from './LoyaltyCodeCard';
vi.mock('../lib/supabase', () => ({ supabase: null }));
const actionCode = 'dbfb3782-f71e-4eb2-8d2a-e40ebf24e353';

it('shows a readable manual fallback without including a recovery value', () => {
  const html = renderToStaticMarkup(<LoyaltyCodeCard action="award" code={{
    code: actionCode, expires_at: new Date(Date.now() + 300_000).toISOString(),
  }} />);
  expect(html).toContain('Stamp code');
  expect(html).toContain('not your recovery key');
  expect(html).toContain('Show manual entry code');
  expect(html).toContain(actionCode);
});

it('does not display or copy an already expired action code', () => {
  const html = renderToStaticMarkup(<LoyaltyCodeCard action="redeem" code={{
    code: actionCode, expires_at: new Date(Date.now() - 1000).toISOString(),
  }} />);
  expect(html).toContain('Reward code');
  expect(html).toContain('This code expired');
  expect(html).not.toContain(actionCode);
  expect(html).not.toContain('Copy one-time code');
});
