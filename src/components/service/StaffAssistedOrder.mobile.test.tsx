import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import StaffAssistedOrder from './StaffAssistedOrder';

vi.mock("../../lib/supabase", () => ({ supabase: null, getPosterUrl: () => null }));
afterEach(() => vi.unstubAllGlobals());

it('renders a closed and named customization sheet with a dedicated action footer on small screens', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
  const markup = renderToStaticMarkup(<StaffAssistedOrder restaurant="fixture" onSubmitted={() => {}} />);
  expect(markup).toContain('<dialog aria-labelledby="staff-item-sheet-title"');
  expect(markup).not.toMatch(/<dialog[^>]*\sopen(?:=|\s|>)/);
  expect(markup).toContain('aria-label="Close item options"');
  expect(markup).toMatch(/<footer[^>]*>[\s\S]*?disabled=""[^>]*>Add to draft<\/button>[\s\S]*?<\/footer>/);
});

it('does not add a mobile modal on desktop or when media queries are unavailable', () => {
  for (const browser of [{ matchMedia: () => ({ matches: false }) }, {}]) {
    vi.stubGlobal('window', browser);
    expect(renderToStaticMarkup(<StaffAssistedOrder restaurant="fixture" onSubmitted={() => {}} />)).not.toContain('<dialog');
  }
});
