import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { Report } from '../../lib/listingReports';
import AdminListingHold from './AdminListingHold';

const restaurant='50000000-0000-4000-8000-000000000001';
const report:Report={id:'50000000-0000-4000-8000-000000000002',item_id:'50000000-0000-4000-8000-000000000003',
  category:'unsafe',created_at:'2026-12-07T19:00:00Z',item_name:'Synthetic item',item_description:null,listing_exists:true,decisions:[]};

function render(row: Report) {
  return renderToStaticMarkup(<AdminListingHold restaurant={restaurant} report={row} client={{rpc:vi.fn()}}
    onRefresh={vi.fn()} onAccessLost={vi.fn()}/>);
}

it('offers a hold but does not render an armed decision on the report row',()=>{
  const html=render(report);
  expect(html).toContain('Place listing on hold');
  expect(html).not.toContain('<form');
});

it('shows private decision context and offers a separate lift action for held items',()=>{
  const html=render({...report,decisions:[{version:1,action:'hold',reason:'Pending review.',created_at:report.created_at}]});
  expect(html).toContain('On platform hold');
  expect(html).toContain('Pending review.');
  expect(html).toContain('Lift hold');
  expect(html).not.toContain('Place listing on hold');
});

it('does not offer a moderation action for a removed item',()=>{
  const html=render({...report,listing_exists:false});
  expect(html).toContain('Listing no longer exists');
  expect(html).not.toContain('<button');
});
