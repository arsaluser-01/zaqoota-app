export type TrafficClient = { functions: { invoke: (name: string, options: any) => Promise<{ data: any; error: any }> } };
type Session = { token: string; expires: number };
const clients = new WeakMap<object, Map<string, { value?: Session; pending?: Promise<Session> }>>();
let memoryClientId: string;
function clientId(): string {
  try { const existing = sessionStorage.getItem('zaqoota-traffic-client'); if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing; }
  catch { /* Private browsing may disable storage. */ }
  const id = memoryClientId ??= crypto.randomUUID();
  try { sessionStorage.setItem('zaqoota-traffic-client', id); } catch { /* In-memory lifetime is enough. */ }
  return id;
}
export function invalidateTrafficSession(client: TrafficClient, code: string) { clients.get(client)?.delete(code); }
export async function getTrafficSession(client: TrafficClient, code: string): Promise<string> {
  let codes = clients.get(client); if (!codes) { codes = new Map(); clients.set(client, codes); }
  let entry = codes.get(code); if (!entry) { entry = {}; codes.set(code, entry); }
  if (entry.value && entry.value.expires > Date.now() + 60000) return entry.value.token;
  if (!entry.pending) {
    const current = entry;
    current.pending = (async () => {
      const { data, error } = await client.functions.invoke('public-traffic', { body: { action: 'session', p_code: code, client_id: clientId() } });
      const expires = Date.parse(data?.expires_at);
      if (error || !/^[0-9a-f-]{36}$/i.test(data?.session_token ?? '') || !Number.isFinite(expires) || expires <= Date.now() + 60000 || expires > Date.now() + 1860000) throw Error('Public session unavailable');
      current.value = { token: data.session_token, expires }; return current.value;
    })().finally(() => { current.pending = undefined; });
  }
  return (await entry.pending!).token;
}
