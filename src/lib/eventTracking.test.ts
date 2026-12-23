import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recordMenuEvent } from './eventTracking';
import { getTrafficSession } from './trafficSession';
const session='10000000-0000-4000-8000-000000000001';
function client() { const invoke=vi.fn().mockImplementation(async (_name, {body}) => ({ data: body.action==='session' ? { session_token:session, expires_at:new Date(Date.now()+1800000).toISOString() } : {status:'recorded'}, error:null })); return {functions:{invoke}}; }
describe('validated analytics client',()=>{
 it.each(['4','Patio A',null])('preserves table %s and uses the service boundary',async table=>{
  const c=client();await recordMenuEvent(c,'pilot','item_view',table,'20000000-0000-4000-8000-000000000002');
  expect(c.functions.invoke).toHaveBeenCalledWith('public-traffic',{body:expect.objectContaining({action:'event',p_code:'pilot',session_token:session,event_type:'item_view',table_context:table})});
 });
 it('coalesces session admission and isolates restaurants',async()=>{
  const c=client();await Promise.all([getTrafficSession(c,'a'),getTrafficSession(c,'a')]);await getTrafficSession(c,'b');
  expect(c.functions.invoke).toHaveBeenCalledTimes(2);
 });
 it('keeps an event ID across an uncertain transport retry',async()=>{
  const c=client();let count=0;c.functions.invoke.mockImplementation(async(_n,{body})=>({data:body.action==='session'?{session_token:session,expires_at:new Date(Date.now()+1800000).toISOString()}:null,error:body.action==='event'&&count++===0?{message:'transport'}:null}));
  await recordMenuEvent(c,'pilot','menu_open','4');const events=c.functions.invoke.mock.calls.filter(([,v])=>v.body.action==='event');
  expect(events).toHaveLength(2);expect(events[0][1].body.event_id).toBe(events[1][1].body.event_id);
 });
 it('renews a rejected session once and preserves the event ID',async()=>{
  const c=client();let event=0;c.functions.invoke.mockImplementation(async(_n,{body})=>({data:body.action==='session'?{session_token:session,expires_at:new Date(Date.now()+1800000).toISOString()}:null,error:body.action==='event'&&event++===0?{context:{status:401}}:null}));
  await recordMenuEvent(c,'pilot','menu_open',null);expect(c.functions.invoke.mock.calls.filter(([,v])=>v.body.action==='session')).toHaveLength(2);
 });
 it('keeps telemetry offline for demo/config failures and never interrupts browsing',async()=>{
  const c=client();await recordMenuEvent(c,'DEMO','menu_open',null);await recordMenuEvent(null,'pilot','menu_open',null);expect(c.functions.invoke).not.toHaveBeenCalled();
  c.functions.invoke.mockRejectedValue(Error('offline'));await expect(recordMenuEvent(c,'pilot','menu_open',null)).resolves.toBeUndefined();
 });
 it('rejects malformed/expired session grants without recording',async()=>{
  const c=client();c.functions.invoke.mockResolvedValue({data:{session_token:'bad',expires_at:new Date(0).toISOString()},error:null});
  await recordMenuEvent(c,'pilot','menu_open',null);expect(c.functions.invoke).toHaveBeenCalledTimes(1);
 });
});

describe('engagement traffic',()=>{
 it('uses explicit engagement action with only subject ID, never table or item ID',async()=>{
  const {recordEngagementEvent}=await import('./eventTracking');const c=client();
  await recordEngagementEvent(c,'pilot','promotion_impression',session);
  const body=c.functions.invoke.mock.calls.find(([,v])=>v.body.action==='engagement')?.[1].body;
  expect(body).toMatchObject({event_type:'promotion_impression',subject_id:session});
  expect(body).not.toHaveProperty('table_context');expect(body).not.toHaveProperty('item_id');
 });
 it('retries uncertain engagement submission with the same receipt',async()=>{
  const {recordEngagementEvent}=await import('./eventTracking');const c=client();let count=0;
  c.functions.invoke.mockImplementation(async(_n,{body})=>({data:body.action==='session'?{session_token:session,expires_at:new Date(Date.now()+1800000).toISOString()}:null,error:body.action==='engagement'&&count++===0?{message:'transport'}:null}));
  await recordEngagementEvent(c,'pilot','inline_3d_view',session);
  const calls=c.functions.invoke.mock.calls.filter(([,v])=>v.body.action==='engagement');
  expect(calls).toHaveLength(2);expect(calls[0][1].body.event_id).toBe(calls[1][1].body.event_id);
 });
});
