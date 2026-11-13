import { GatewayDatabase, TrafficConfig, trafficIpHash, trafficReply, trafficStatus, uuidPattern } from './traffic.ts';
export async function admitMedia(db: GatewayDatabase, req: Request, config: TrafficConfig, body: any, kind: 'model' | 'gallery'): Promise<Response | null> {
 if (!uuidPattern.test(body.session_token ?? '')) return trafficReply(401, { status: 'session_expired' });
 let ip: string; try { ip = await trafficIpHash(req, config); } catch { return trafficReply(503, { error: 'Media identity unavailable' }); }
 try {
  const { data, error } = await db.rpc('admit_traffic_media', { p_code: body.p_code, p_session: body.session_token, p_ip_hash: ip, p_kind: kind, p_item: body.item_id });
  if (error || !data?.status || !['allowed','invalid','session_expired','not_found','rate_limited'].includes(data.status)) return trafficReply(503, { error: 'Media authorization unavailable' });
  if (data.status !== 'allowed') return trafficReply(trafficStatus(data.status), { status: data.status });
  return null;
 } catch { return trafficReply(503, { error: 'Media authorization unavailable' }); }
}
