import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import AdminSupportChecks from './AdminSupportChecks';

describe('restaurant support checks disclosure', () => {
  it('uses a native, initially collapsed disclosure and keeps report controls mounted', () => {
    const html = renderToStaticMarkup(<AdminSupportChecks><button>Check menu</button></AdminSupportChecks>);
    expect(html).toMatch(/<details class="[^"]+"><summary class="[^"]+">Restaurant support checks<\/summary>/);
    expect(html).toContain('<button>Check menu</button>');
    expect(html).toContain('Read-only checks');
    expect(html).not.toMatch(/<details[^>]+ open/);
  });
});
