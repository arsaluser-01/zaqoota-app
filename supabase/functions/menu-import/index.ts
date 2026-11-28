// @ts-ignore -- Supabase Edge resolves npm: imports with Deno.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';
import { parsePages } from '../_shared/menuImport.ts';
import { model, requestExtraction } from './provider.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): void;
};

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const maxBodyBytes = 2100000;
function respond(status: number, body: unknown) {
  return Response.json(body, { status, headers: { ...cors, 'Cache-Control': 'no-store' } });
}

async function readBody(request: Request) {
  if (!request.body || Number(request.headers.get('content-length')) > maxBodyBytes) throw new Error('Body too large');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBodyBytes) {
        await reader.cancel();
        throw new Error('Body too large');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const data = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return respond(405, { error: 'method' });
  const bearer = request.headers.get('Authorization')?.match(/^Bearer ([^ ]+)$/i)?.[1];
  if (!bearer) return respond(401, { error: 'sign_in' });
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return respond(503, { error: 'disabled' });
  // The staging project is pinned to a deterministic mock provider. It never
  // reads a provider key or sends uploaded menu content to an external service.
  const stagingMock = new URL(url).hostname === 'xhmjsqpegnmexqasjuvr.supabase.co';
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const { data: { user }, error } = await supabase.auth.getUser(bearer);
    if (error || !user) return respond(401, { error: 'sign_in' });
    let body;
    try { body = await readBody(request); } catch { return respond(400, { error: 'invalid_upload' }); }
    if (!body || typeof body.restaurant !== 'string' ||
      !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.restaurant)) return respond(400, { error: 'invalid_restaurant' });
    const auth = { p_restaurant: body.restaurant, p_user: user.id };
    const { data: allowed, error: permissionError } = await supabase.rpc('menu_import_available', auth);
    if (permissionError) return respond(permissionError.code === '42501' ? 403 : 503, { error: 'unavailable' });
    const key = stagingMock ? undefined : Deno.env.get('MENU_IMPORT_OPENAI_KEY');
    const enabled = allowed === true && (stagingMock || (Deno.env.get('MENU_IMPORT_ENABLED') === 'true' && Boolean(key)));
    if (body.action === 'status') return respond(200, { enabled, mocked: stagingMock });
    if (!enabled) return respond(503, { error: 'disabled' });
    if (body.action !== 'extract') return respond(400, { error: 'invalid_upload' });
    let pages;
    try { pages = parsePages(body.pages); } catch { return respond(400, { error: 'invalid_upload' }); }
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(pages))));
    const hash = Array.from(digest, value => value.toString(16).padStart(2, '0')).join('');
    const { data: reservation, error: reservationError } = await supabase.rpc('reserve_menu_import', { ...auth, p_hash: hash });
    if (reservationError) return respond(503, { error: 'unavailable' });
    if (reservation.state === 'cached') return respond(200, { items: reservation.items });
    if (reservation.state === 'limit') return respond(429, { error: 'limit' });
    if (reservation.state === 'duplicate') return respond(409, { error: 'duplicate' });
    if (reservation.state !== 'reserved') return respond(503, { error: 'disabled' });
    let result = { items: null as Awaited<ReturnType<typeof requestExtraction>>['items'], inputTokens: null as number | null, outputTokens: null as number | null };
    if (stagingMock) {
      result = { items: [
        { category: 'Grill', name: 'Demo Chicken Karahi', description: 'A staging-only sample dish for menu import review.', price: 1450, currency: 'PKR', dietary: null, warning: null },
        { category: 'Rice', name: 'Demo Chicken Biryani', description: 'A staging-only sample dish for menu import review.', price: 720, currency: 'PKR', dietary: null, warning: null },
        { category: 'Drinks', name: 'Demo Mint Lemonade', description: 'A staging-only sample drink for menu import review.', price: 380, currency: 'PKR', dietary: null, warning: null },
      ], inputTokens: null, outputTokens: null };
    } else {
      try { result = await requestExtraction(pages, key!); } catch { /* Never expose provider diagnostics or document content. */ }
    }
    const { error: finishError } = await supabase.rpc('finish_menu_import', {
      p_id: reservation.id, p_items: result.items, p_model: model, p_input: result.inputTokens, p_output: result.outputTokens,
    });
    if (finishError || !result.items) return respond(502, { error: 'provider' });
    return respond(200, { items: result.items, mocked: stagingMock });
  } catch {
    return respond(503, { error: 'unavailable' });
  }
});
