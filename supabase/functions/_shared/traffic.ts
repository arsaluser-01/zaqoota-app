export type GatewayDatabase = { rpc: (name: string, args: any) => PromiseLike<{ data: any; error: any }> };
export type TrafficConfig = { ipHeader?: string; secret?: string };
export const trafficHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
export const trafficReply = (status: number, value: unknown) => new Response(JSON.stringify(value), { status, headers: trafficHeaders });
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** No unverified fallback IP header or common 'unknown' client bucket. Configure only after a gateway test. */
export async function trafficIpHash(request: Request, config: TrafficConfig): Promise<string> {
  if (!['cf-connecting-ip', 'x-real-ip'].includes(config.ipHeader ?? '') || !config.secret || config.secret.length < 32) throw Error('Traffic identity configuration missing');
  const ip = request.headers.get(config.ipHeader!)?.trim();
  if (!ip || ip.length > 45 || !/^[a-fA-F0-9:.]+$/.test(ip) || (!ip.includes(':') && !/^\d{1,3}(\.\d{1,3}){3}$/.test(ip))) throw Error('Trusted client address missing');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(config.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ip)))).map(b => b.toString(16).padStart(2, '0')).join('');
}
export function trafficStatus(status: string): number { return status === 'session_expired' ? 401 : status === 'rate_limited' ? 429 : status === 'not_found' ? 404 : status === 'invalid' ? 400 : 200; }

export class TrafficBodyError extends Error { constructor(public status: number) { super('Invalid traffic request'); } }
/** Enforce the byte limit while streaming, including absent or dishonest content-length. */
export async function readTrafficBody(req: Request): Promise<any> {
 if (Number(req.headers.get('content-length') || 0) > 2048) throw new TrafficBodyError(413);
 const reader = req.body?.getReader(); if (!reader) throw new TrafficBodyError(400);
 const chunks: Uint8Array[] = []; let total = 0;
 try {
  while (true) {
   const { done, value } = await reader.read(); if (done) break;
   total += value.byteLength;
   if (total > 2048) { void reader.cancel(); throw new TrafficBodyError(413); }
   chunks.push(value);
  }
 } finally { reader.releaseLock(); }
 const bytes = new Uint8Array(total); let offset = 0;
 for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
 try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch { throw new TrafficBodyError(400); }
}
