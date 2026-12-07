import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import AdminEntitlementSummary, { AdminEntitlementStatus } from './AdminEntitlementSummary';

const render = (effective: unknown) => renderToStaticMarkup(
  <><h3><AdminEntitlementStatus effective={effective} /></h3>
  <AdminEntitlementSummary effective={effective} start="7 December" paidThrough="8 December" /></>,
);

describe('effective entitlement explanation', () => {
  it('keeps demo access separate from paid agreement dates and shows a real zero limit', () => {
    const html = render({ status:'demo', menu:true, ar:false, dish_limit:3, ar_limit:0 });
    expect(html).toContain('time-limited demo grants access separately');
    expect(html).toContain('AR is not included in the current limits');
    expect(html).toContain('<dt>AR limit</dt><dd>0');
    expect(html).toContain('<dt>Menu entitlement</dt><dd>On');
  });

  it('separates legacy access from an unassigned restaurant without access', () => {
    expect(render({ status:'unassigned', menu:true, ar:true })).toContain('<dt>AR limit</dt><dd>Legacy');
    const off = render({ status:'unassigned', menu:false, ar:false });
    expect(off).toContain('No package agreement or legacy access');
    expect(off).toContain('<dt>AR limit</dt><dd>Not assigned');
    expect(off).not.toContain('<dd>Legacy');
  });

  it('does not turn missing or malformed access into Off or Legacy', () => {
    expect(render(null)).toContain('Status unavailable');
    const html = render({ status:'active', menu:'false', ar:null, dish_limit:-1, ar_limit:null });
    expect(html.match(/<dd>Unavailable<\/dd>/g)).toHaveLength(4);
    expect(html).not.toContain('<dd>Legacy');
  });

  it.each([
    ['active','Active'], ['grace','Grace period'], ['pending','Pending payment'],
    ['upcoming','Upcoming'], ['expired','Expired'], ['suspended','Suspended'],
  ])('renders the server state %s without guessing from display dates', (status, title) => {
    const html = render({ status, menu:true, ar:false });
    expect(html).toContain('<h3>' + title + '</h3>');
    expect(html).toContain('<dt>Menu entitlement</dt><dd>On');
    expect(html).toContain('<dt>AR entitlement</dt><dd>Off');
  });

  it('does not attribute a suspension to a zero package quota', () => {
    const html = render({ status:'suspended', menu:true, ar:false, ar_limit:0 });
    expect(html).not.toContain('AR is not included in the current limits');
  });
});
