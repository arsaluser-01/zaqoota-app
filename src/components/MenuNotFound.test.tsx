import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { MenuNotFound } from './MenuNotFound';

vi.mock('./ThemeToggle', () => ({ ThemeToggle: () => null }));

it('labels an unavailable dish and offers a return to its menu', () => {
  const html = renderToStaticMarkup(<MenuNotFound code="synthetic" errorType="not_found" onBackToMenu={() => {}} />);
  expect(html).toContain('Dish unavailable');
  expect(html).toContain('Back to menu');
  expect(html).not.toContain('Open Demo Menu');
});

it('keeps genuine missing-menu and network recovery distinct', () => {
  const missing = renderToStaticMarkup(<MenuNotFound code="synthetic" errorType="not_found" onTryDemo={() => {}} />);
  const network = renderToStaticMarkup(<MenuNotFound code="synthetic" errorType="network_error" onRetry={() => {}} />);
  expect(missing).toContain('Menu not found.');
  expect(missing).toContain('Open Demo Menu');
  expect(network).toContain('Connection error');
  expect(network).toContain('Try again');
});
