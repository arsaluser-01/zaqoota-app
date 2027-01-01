import {describe,expect,it} from 'vitest';
import {acceptsWaiterAction,attentionStyles,laneForRequest,waiterOwnsRequest} from './waiterAttention';
import type {ServiceRequest} from './service';

const request=(patch:Partial<ServiceRequest>={}):ServiceRequest=>({
 id:'sample',table_key:'1',kind:'water',status:'pending',accepted_at:null,completed_at:null,accepted_by:null,
 created_at:'2026-12-10T00:00:00Z',escalation_level:'normal',...patch,
});
describe('waiter attention lanes',()=>{
 it('separates overdue/escalated, new, accepted and closed requests',()=>{
  expect(laneForRequest(request({escalated_at:'2026-12-10T00:01:00Z'}))).toBe('help');
  expect(laneForRequest(request({escalation_level:'overdue',status:'accepted'}))).toBe('help');
  expect(laneForRequest(request({status:'accepted'}))).toBe('active');
  expect(laneForRequest(request())).toBe('new');
  expect(laneForRequest(request({status:'completed',escalation_level:'critical'}))).toBeNull();
 });
 it('shows the completion action to the waiter receiving an accepted handover, not the old one',()=>{
  const moved=request({status:'accepted',accepted_by:'original',assigned_to:'replacement'});
  expect(waiterOwnsRequest(moved,'replacement')).toBe(true);
  expect(acceptsWaiterAction(moved,'replacement')).toBe(true);
  expect(acceptsWaiterAction(moved,'original')).toBe(false);
  expect(acceptsWaiterAction(request({status:'accepted',accepted_by:'original'}),'original')).toBe(true);
  expect(acceptsWaiterAction(request({status:'completed',accepted_by:'original'}),'original')).toBe(false);
 });
 it('keeps label contrast above WCAG AA in light and dark palettes',()=>{
  const lum=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
   .reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
  for(const style of Object.values(attentionStyles)){
   for(const dark of ['', 'dark:']){
    const items=style.surface.split(' ');
    const colors=['bg','text'].map(key=>items.find(x=>x.startsWith(dark+key+'-['))!.match(/#[a-f0-9]{6}/i)![0]);
    const [lo,hi]=colors.map(lum).sort((a,b)=>a-b);
    expect((hi+.05)/(lo+.05)).toBeGreaterThanOrEqual(4.5);
   }
  }
 });
});
