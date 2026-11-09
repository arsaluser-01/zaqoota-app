import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OwnerMessage, ownerProgress } from './OwnerMessage';
describe('plain owner feedback', () => {
  it('preserves actionable nontechnical validation', () => {
    expect(renderToStaticMarkup(<OwnerMessage message="GLB must be under 50 MB" fallback="Could not save" />)).toContain('<p>GLB must be under 50 MB</p>');
  });
  it('keeps backend diagnostics accessible but collapsed', () => {
    const html = renderToStaticMarkup(<OwnerMessage message="Supabase RPC failed in models bucket" fallback="Could not publish" />);
    expect(html).toContain('<p>Could not publish</p>'); expect(html).toContain('<details>'); expect(html).not.toContain('<details open'); expect(html).toContain('Supabase RPC failed in models bucket');
  });
  it('keeps useful progress and simplifies backend implementation steps', () => {
    expect(ownerProgress('Uploading gallery photo 2 of 4…')).toBe('Uploading gallery photo 2 of 4…');
    expect(ownerProgress('Updating dish cover reference in database…')).toBe('Saving dish and media…');
  });
});
