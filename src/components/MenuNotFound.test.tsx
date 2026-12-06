import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MenuNotFound } from './MenuNotFound';

vi.mock('./ThemeToggle', () => ({ ThemeToggle: () => null }));

describe('customer menu recovery choices', () => {
  it('offers code correction, not a demo, for an unknown restaurant', () => {
    const html = renderToStaticMarkup(<MenuNotFound code="fixture" onRetry={() => {}} onTryDemo={() => {}} onChooseAnother={() => {}} />);
    expect(html).toContain('Enter a different code');
    expect(html).not.toContain('Open Demo Menu');
    expect(html).not.toContain('Try again');
  });

  it.each(['network_error', 'server_error', 'missing_config'] as const)('allows retry on the current link for %s', errorType => {
    const html = renderToStaticMarkup(<MenuNotFound code="fixture" errorType={errorType} onRetry={() => {}} onChooseAnother={() => {}} />);
    expect(html).toContain('Try again');
    expect(html).not.toContain('Enter a different code');
  });

  it('keeps the back-to-menu action for a missing dish', () => {
    const html = renderToStaticMarkup(<MenuNotFound code="fixture" onBackToMenu={() => {}} />);
    expect(html).toContain('Dish unavailable');
    expect(html).toContain('Back to menu');
    expect(html).not.toContain('Enter a different code');
  });
});
