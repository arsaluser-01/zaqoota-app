import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import AdminSupportChecks from './AdminSupportChecks';

describe('AdminSupportChecks', () => {
  it('uses independent native disclosures with clear topic names', () => {
    const html = renderToStaticMarkup(<AdminSupportChecks sections={[
      { id:'menu', title:'Menu, QR & imports', content:<p>Menu report</p> },
      { id:'ar', title:'AR models', content:<p>AR report</p> },
    ]} />);
    expect(html.match(/<details/g)).toHaveLength(3);
    expect(html.match(/<summary/g)).toHaveLength(3);
    expect(html).toContain('Restaurant support checks');
    expect(html).toContain('Menu, QR &amp; imports');
    expect(html).toContain('AR models');
    expect(html).not.toContain(' aria-expanded=');
  });

  it('does not mount report components before opening their individual topic', () => {
    const report = vi.fn(() => <button>Check menu report</button>);
    const Report = report;
    const html = renderToStaticMarkup(<AdminSupportChecks sections={[
      { id:'menu', title:'Menu', content:<Report /> },
    ]} />);
    expect(report).not.toHaveBeenCalled();
    expect(html).not.toContain('Check menu report');
  });
});
