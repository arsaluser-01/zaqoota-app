import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import AdminGuestActivity from './AdminGuestActivity';

vi.mock('../../lib/supabase', () => ({ supabase: null }));

it('primes the activity status region before an operator starts a check', () => {
  const html = renderToStaticMarkup(<AdminGuestActivity restaurant="synthetic" onAccessLost={() => {}} />);
  expect(html).toContain('role="status" aria-atomic="true"');
  expect(html).toContain('aria-disabled="false"');
  expect(html).not.toContain('Checking recorded activity');
  expect(html).not.toContain('Recorded guest activity updated');
});
