import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import StaffService from './StaffService';
import { OwnerQrSection } from '../owner/OwnerQrSection';
import type { OwnerRestaurant } from '../../types/owner';

vi.mock('../../lib/supabase', () => ({ supabase: null }));

afterEach(() => vi.unstubAllGlobals());

it('renders the compact, responsive staff entry with touch-sized invitation and sign-out actions', () => {
  vi.stubGlobal('location', { search: '', hash: '#invite=synthetic-invite' });
  const html = renderToStaticMarkup(<StaffService userId="staff" onLogout={() => {}} />);
  expect(html).toMatch(/<main class="[^"]*min-h-screen[^"]*px-3/);
  expect(html).toContain('Staff workspace');
  expect(html).not.toContain('Daavaro · Team');
  expect(html).toMatch(/<button class="[^"]*min-h-\[44px\][^"]*">Accept staff invitation<\/button>/);
  expect(html).toMatch(/<button class="[^"]*min-h-\[44px\][^"]*">Sign out<\/button>/);
  expect(html).not.toContain('synthetic-invite');
  expect(html).not.toContain('Owner dashboard');
});

it('keeps print designs and plain QR actions without linking to table management', () => {
  const restaurant = { id: 'test-restaurant', public_code: 'test-code', name: 'Test restaurant' } as OwnerRestaurant;
  const html = renderToStaticMarkup(<OwnerQrSection restaurant={restaurant} />);
  expect(html).toContain('Print designs');
  expect(html).toContain('Download PNG');
  expect(html).toContain('Table Context (Optional)');
  expect(html).not.toContain('Manage table service');
  expect(html).not.toContain('href="/staff');
});
