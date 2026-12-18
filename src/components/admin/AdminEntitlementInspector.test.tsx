// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import AdminEntitlementInspector from './AdminEntitlementInspector';

it('closes the read-only package preview and returns focus to its summary', async () => {
  const scope = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const previous = scope.IS_REACT_ACT_ENVIRONMENT;
  scope.IS_REACT_ACT_ENVIRONMENT = true;
  const element = document.createElement('div');
  document.body.append(element);
  const root = createRoot(element);
  try {
    await act(async () => root.render(React.createElement(AdminEntitlementInspector, {
      effective: { status: 'expired', dish_limit: 4, ar_limit: 0 },
      subscription: null,
      dishes: [],
      plans: [{ id: 'published', name: 'Menu', version: 2, dish_limit: 12, ar_limit: 0 }],
    })));
    const panel = element.querySelector('details')!;
    const summary = panel.querySelector('summary')!;
    expect(panel.open).toBe(false);
    expect(summary.textContent).toContain('Show preview');
    await act(async () => {
      panel.open = true;
      panel.dispatchEvent(new Event('toggle'));
    });
    expect(summary.textContent).toContain('Hide preview');
    const close = panel.querySelector('button')!;
    expect(close.textContent?.trim()).toBe('Close preview');
    expect(close.type).toBe('button');
    expect(panel.querySelector('form')).toBeNull();
    close.focus();
    await act(async () => {
      close.click();
      panel.dispatchEvent(new Event('toggle'));
    });
    expect(panel.open).toBe(false);
    expect(document.activeElement).toBe(summary);
    expect(summary.textContent).toContain('Show preview');
  } finally {
    await act(async () => root.unmount());
    element.remove();
    scope.IS_REACT_ACT_ENVIRONMENT = previous;
  }
});
