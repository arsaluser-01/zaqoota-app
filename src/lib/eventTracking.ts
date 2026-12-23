import type { LogEventType } from '../types/menu';
import { getTrafficSession, invalidateTrafficSession, TrafficClient } from './trafficSession';
/** Best-effort recording never interrupts the menu. A retry keeps the same event ID. */
export async function recordMenuEvent(client: TrafficClient | null, code: string, event: LogEventType, table: string | null, item: string | number | null = null): Promise<void> {
  if (!client || code.toLowerCase() === 'demo') return;
  try {
    const eventId = crypto.randomUUID();
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await getTrafficSession(client, code);
      const { data, error } = await client.functions.invoke('public-traffic', { body: { action: 'event', p_code: code, session_token: token, event_id: eventId, event_type: event, table_context: table, item_id: item === null ? null : String(item) } });
      if ((data?.status === 'session_expired' || error?.context?.status === 401) && attempt === 0) { invalidateTrafficSession(client, code); continue; }
      // At most one transport retry; the receipt makes an uncertain prior success idempotent.
      if (error && attempt === 0) continue;
      return;
    }
  } catch { /* Photos, prices and AR remain usable if telemetry is unavailable. */ }
}

export type EngagementEvent = 'promotion_impression' | 'inline_3d_view';
/** Same admission and idempotent receipt as ordinary traffic; no table or user data. */
export async function recordEngagementEvent(client: TrafficClient | null, code: string, event: EngagementEvent, subject: string|number): Promise<void> {
 if (!client || code.toLowerCase()==='demo') return;
 try{
  const eventId=crypto.randomUUID();
  for(let attempt=0;attempt<2;attempt++){
   const token=await getTrafficSession(client,code);
   const {data,error}=await client.functions.invoke('public-traffic',{body:{action:'engagement',p_code:code,session_token:token,event_id:eventId,event_type:event,subject_id:String(subject)}});
   if((data?.status==='session_expired'||error?.context?.status===401)&&attempt===0){invalidateTrafficSession(client,code);continue;}
   if(error&&attempt===0)continue;
   return;
  }
 }catch{/* Telemetry must never block menu or model. */}
}
