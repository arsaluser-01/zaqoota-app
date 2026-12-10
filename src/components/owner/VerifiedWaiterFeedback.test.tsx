import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {describe,expect,it,vi} from 'vitest';
import {FeedbackRatingDetails,FeedbackReportCards,WaiterRatingSummary} from './OwnerFeedbackSection';
vi.mock('../../lib/supabase',()=>({supabase:null}));
const base={
 overall:4.5,total:3,distribution:[0,0,0,1,2],food:null,service:null,cleanliness:null,value:null,rows:[],
 waiter_ratings:[{waiter_key:'example',display_name:'Fixture waiter',rating_count:2,average:3.25}],
};
describe('private feedback ratings presentation',()=>{
 it('keeps the restaurant average and per-waiter average separate',()=>{
  const restaurant=renderToStaticMarkup(<FeedbackReportCards report={base} rating={null} onRating={vi.fn()}/>);
  const waiter=renderToStaticMarkup(<WaiterRatingSummary report={base}/>);
  expect(restaurant).toContain('Restaurant ratings');
  expect(restaurant).toContain('4.50 / 5');
  expect(restaurant).not.toContain('Fixture waiter');
  expect(waiter).toContain('Waiter ratings');
  expect(waiter).toContain('Fixture waiter');
  expect(waiter).toContain('3.25 / 5');
  expect(waiter).toContain('2 ratings');
 });
 it('shows a waiter-only rating in an individual response',()=>{
  const data={id:'x',overall:4 as const,food:null,service:null,cleanliness:null,value:null,comment:null,table_label:'1',
    created_at:'2026-12-10T00:00:00Z',reviewed_at:null,waiter_rating:2 as const,waiter_display_name:'Fixture waiter'};
  const html=renderToStaticMarkup(<FeedbackRatingDetails row={data}/>);
  expect(html).toContain('Waiter service');
  expect(html).toContain('Fixture waiter');
  expect(html).toContain('2 / 5');
 });
});
