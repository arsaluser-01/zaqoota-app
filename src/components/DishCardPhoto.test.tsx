import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DishCardPhoto } from './DishCardPhoto';

vi.mock('../lib/supabase', () => ({ getPosterUrl: (path: string | null) => path }));

describe('public menu card posters', () => {
  it('loads the unchanged URL lazily with async decode; creates no competing responsive variants or preload', () => {
    const url = 'https://media.example.invalid/dish.jpeg?version=1';
    const html = renderToStaticMarkup(<DishCardPhoto posterPath={url} />);
    expect(html).toContain('src="' + url + '"');
    expect(html).toContain('alt=""');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).not.toMatch(/srcset|preload|fetchpriority/i);
  });

  it('does not start any image request for a missing poster and hides the fallback icon from screen readers', () => {
    const html = renderToStaticMarkup(<DishCardPhoto posterPath={null} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('data-photo-placeholder');
    expect(html).not.toContain('<img');
  });
});
