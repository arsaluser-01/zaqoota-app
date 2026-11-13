import { getTrafficSession, invalidateTrafficSession, TrafficClient } from './trafficSession';
/** Expiry and transient network recovery are bounded; HTTP rate-limit responses are never retried. */
export async function invokePublicMedia(client: TrafficClient, name: string, code: string, itemId: string, signal?: AbortSignal) {
 for (let attempt=0;attempt<2;attempt++) {
  signal?.throwIfAborted();
  const token=await getTrafficSession(client,code);signal?.throwIfAborted();
  const result=await client.functions.invoke(name,{body:{p_code:code,item_id:itemId,session_token:token},...(signal?{signal}:{})});
  signal?.throwIfAborted();
  if (attempt===0 && (result.data?.status==='session_expired'||result.error?.context?.status===401)) {invalidateTrafficSession(client,code);continue;}
  if (attempt===0 && result.error?.name==='FunctionsFetchError') continue;
  return result;
 }
 throw Error('Media session unavailable');
}
