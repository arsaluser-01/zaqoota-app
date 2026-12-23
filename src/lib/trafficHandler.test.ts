import {describe,expect,it,vi} from 'vitest';
import {createTrafficHandler} from '../../supabase/functions/public-traffic/handler';
import {trafficIpHash} from '../../supabase/functions/_shared/traffic';
const id='10000000-0000-4000-8000-000000000001';
const config={ipHeader:'x-real-ip',secret:'a'.repeat(32)};
const body={action:'event',p_code:'pilot',session_token:id,event_id:id,event_type:'item_view',item_id:id,table_context:'4'};
const request=(data:any,headers:any={})=>new Request('https://test.invalid/',{method:'POST',headers:{'x-real-ip':'192.0.2.1',...headers},body:JSON.stringify(data)});
describe('public traffic boundary',()=>{
 it('passes only validated parameters and a keyed IP hash to the service RPC',async()=>{
  const rpc=vi.fn().mockResolvedValue({data:{status:'recorded'},error:null});const response=await createTrafficHandler({rpc},config)(request({...body,p_ip_hash:'attacker',restaurant_id:'other'}));
  expect(response.status).toBe(200);expect(rpc).toHaveBeenCalledWith('record_traffic_event',expect.objectContaining({p_code:'pilot',p_ip_hash:expect.stringMatching(/^[a-f0-9]{64}$/)}));
  expect(rpc.mock.calls[0][1].p_ip_hash).not.toBe('attacker');expect(rpc.mock.calls[0][1]).not.toHaveProperty('restaurant_id');
 });
 it.each([{...body,event_type:'sale'},{...body,item_id:null},{...body,table_context:'bad\nlabel'},{...body,event_id:'bad'}])('rejects malformed events before accessing the DB',async data=>{
  const rpc=vi.fn();expect((await createTrafficHandler({rpc},config)(request(data))).status).toBe(400);expect(rpc).not.toHaveBeenCalled();
 });
 it('fails closed without a configured verified ingress header/secret',async()=>{
  const rpc=vi.fn();expect((await createTrafficHandler({rpc},{})(request(body))).status).toBe(503);expect(rpc).not.toHaveBeenCalled();
  await expect(trafficIpHash(request(body,{'x-real-ip':'192.0.2.1, 198.51.100.1'}),config)).rejects.toThrow();
 });
 it('does not select an unconfigured spoofed forwarding header',async()=>{
  expect(await trafficIpHash(request(body,{'cf-connecting-ip':'198.51.100.1'}),config)).toBe(await trafficIpHash(request(body),config));
 });
 it.each([['session_expired',401],['rate_limited',429],['not_found',404],['duplicate',200],['dropped',200]] as const)('maps %s correctly',async(status,code)=>{
  const rpc=vi.fn().mockResolvedValue({data:{status},error:null});expect((await createTrafficHandler({rpc},config)(request(body))).status).toBe(code);
 });
 it('rejects oversized/malformed bodies, masks DB diagnostics and handles OPTIONS',async()=>{
  const rpc=vi.fn().mockResolvedValue({error:{message:'secret internal error'}});const handler=createTrafficHandler({rpc},config);
  expect((await handler(request({...body,extra:'x'.repeat(2100)}))).status).toBe(413);
  const result=await handler(request(body));expect(result.status).toBe(503);expect(await result.text()).not.toContain('secret internal');
  expect((await handler(new Request('https://test.invalid/',{method:'OPTIONS'}))).status).toBe(204);
 });
});

describe('engagement boundary',()=>{
 const engagement={action:'engagement',p_code:'pilot',session_token:id,event_id:id,event_type:'promotion_impression',subject_id:id};
 it('routes explicit typed subject only through the new service writer',async()=>{
  const rpc=vi.fn().mockResolvedValue({data:{status:'recorded'}});
  expect((await createTrafficHandler({rpc},config)(request({...engagement,restaurant_id:'foreign'}))).status).toBe(200);
  expect(rpc).toHaveBeenCalledWith('record_engagement_event',expect.objectContaining({p_subject:id,p_event:'promotion_impression',p_code:'pilot'}));
  expect(rpc.mock.calls[0][1]).not.toHaveProperty('restaurant_id');
 });
 it.each([{...engagement,subject_id:'bad'},{...engagement,event_type:'promotion_click'},{...engagement,item_id:id},{...engagement,table_context:'1'},{...body,event_type:'inline_3d_view'}])('rejects wrong event or ambiguous subject',async data=>{
  const rpc=vi.fn();expect((await createTrafficHandler({rpc},config)(request(data))).status).toBe(400);expect(rpc).not.toHaveBeenCalled();
 });
});
