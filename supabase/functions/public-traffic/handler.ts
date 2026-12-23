import { GatewayDatabase, TrafficConfig, trafficHeaders, trafficIpHash, trafficReply, trafficStatus, uuidPattern, readTrafficBody, TrafficBodyError } from '../_shared/traffic.ts';
export function createTrafficHandler(db: GatewayDatabase, config: TrafficConfig) {
 return async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: trafficHeaders });
  if (req.method !== 'POST') return trafficReply(405, { error: 'Method not allowed' });
  let body: any;
  try {
   body = await readTrafficBody(req);
   if (!body || typeof body.p_code !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(body.p_code)) return trafficReply(400, { status: 'invalid' });
   if (body.action === 'session') {
    if(!uuidPattern.test(body.client_id ?? ''))return trafficReply(400,{status:'invalid'});
   } else {
    if(!uuidPattern.test(body.session_token ?? '') || !uuidPattern.test(body.event_id ?? ''))return trafficReply(400,{status:'invalid'});
    if(body.action==='engagement'){
     if(!['promotion_impression','inline_3d_view'].includes(body.event_type)||!uuidPattern.test(body.subject_id??'')||body.item_id!=null||body.table_context!=null)return trafficReply(400,{status:'invalid'});
    }else if(body.action!=='event'||!['menu_open','item_view','ar_start','ar_failed'].includes(body.event_type)||(body.item_id!=null&&!uuidPattern.test(body.item_id))||(body.event_type!=='menu_open'&&!uuidPattern.test(body.item_id??''))||(body.table_context!=null&&(typeof body.table_context!=='string'||body.table_context.length>64||/[\x00-\x1f\x7f]/.test(body.table_context))))return trafficReply(400,{status:'invalid'});
   }
  } catch (error) { return trafficReply(error instanceof TrafficBodyError ? error.status : 400, { status: 'invalid' }); }
  let ip: string; try { ip = await trafficIpHash(req, config); } catch { return trafficReply(503, { error: 'Traffic identity unavailable' }); }
  try {
   const { data, error } = body.action === 'session' ? await db.rpc('open_traffic_session', { p_code: body.p_code, p_client_id: body.client_id, p_ip_hash: ip }) : body.action==='engagement' ? await db.rpc('record_engagement_event',{p_code:body.p_code,p_session:body.session_token,p_ip_hash:ip,p_event_id:body.event_id,p_event:body.event_type,p_subject:body.subject_id}) : await db.rpc('record_traffic_event', { p_code: body.p_code, p_session: body.session_token, p_ip_hash: ip, p_event_id: body.event_id, p_event: body.event_type, p_table: body.table_context ?? null, p_item: body.item_id ?? null });
   if (error || !data?.status || !['allowed','recorded','duplicate','dropped','invalid','not_found','session_expired','rate_limited'].includes(data.status)) return trafficReply(503, { error: 'Traffic service unavailable' });
   return trafficReply(trafficStatus(data.status), data);
  } catch { return trafficReply(503, { error: 'Traffic service unavailable' }); }
 };
}
