import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ListingReport } from './ListingReport';

describe('listing report disclosure', () => {
  it.each([false, true])('renders a closed accessible trigger without mounting the report form (signedIn=%s)', signedIn => {
    const html = renderToStaticMarkup(<ListingReport client={null} code="synthetic" itemId="test-item" signedIn={signedIn} onSignIn={vi.fn()} />);
    expect(html).toContain('Report this item');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toMatch(/aria-controls="([^"]+)"/);
    expect(html).not.toContain('<form');
    expect(html).not.toContain('Loading report form');
  });
});
