import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HomeScanner } from './HomeScanner';

vi.mock('./ThemeToggle', () => ({ ThemeToggle: () => null }));

describe('restaurant link recovery', () => {
  it('explains an invalid link and associates recovery instructions with the code input', () => {
    const html = renderToStaticMarkup(<HomeScanner invalidLink onNavigateToCode={() => {}} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('Scan the restaurant');
    expect(html).toContain('aria-describedby="menu-link-recovery"');
    expect(html).toContain('for="restaurant-code-input"');
  });

  it('leaves the normal scanner free of an error alert', () => {
    const html = renderToStaticMarkup(<HomeScanner onNavigateToCode={() => {}} />);
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('aria-describedby="menu-link-recovery"');
  });
});
