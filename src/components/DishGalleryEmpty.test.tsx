import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DishGalleryEmpty } from './DishGalleryEmpty';

describe('guest dish photo feedback', () => {
  it('shows loading, not an empty verdict, while the gallery is being checked', () => {
    const html=renderToStaticMarkup(<DishGalleryEmpty status="loading" onRetry={()=>{}}/>);
    expect(html).toContain('Loading photos');
    expect(html).not.toContain('No photo available');
    expect(html).not.toContain('Retry photos');
  });
  it('offers retry for a failed gallery read rather than claiming the dish has no photos', () => {
    const html=renderToStaticMarkup(<DishGalleryEmpty status="error" onRetry={()=>{}}/>);
    expect(html).toContain('Could not load photos');
    expect(html).toContain('Retry photos');
    expect(html).not.toContain('No photo available');
  });
  it('reports a confirmed empty gallery without an unnecessary retry', () => {
    const html=renderToStaticMarkup(<DishGalleryEmpty status="ready" onRetry={()=>{}}/>);
    expect(html).toContain('No photo available');
    expect(html).not.toContain('Retry photos');
  });
});
