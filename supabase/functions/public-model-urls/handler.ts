type Database = { from: (table: string) => any; rpc: (name: string, args: any) => any; storage: any };
const headers = { 'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const reply = (status: number, value: unknown) => new Response(JSON.stringify(value), { status, headers });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Never accept a Storage path from the caller. Only the approved active model of
// the requested visible dish may be signed by this privileged server client.
export function createModelHandler(db: Database) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });
    try {
      if (Number(req.headers.get('content-length') || 0) > 2048) return reply(413, { error: 'Request too large' });
      const raw = await req.text();
      if (raw.length > 2048) return reply(413, { error: 'Request too large' });
      const { p_code: code, item_id: itemId } = JSON.parse(raw);
      if (typeof code !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(code) || typeof itemId !== 'string' || !uuid.test(itemId)) {
        return reply(400, { error: 'Invalid parameters' });
      }
      const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') ||
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip))))
        .map(byte => byte.toString(16).padStart(2, '0')).join('');
      const { data: allowed, error: limitError } = await db.rpc('check_gallery_rate_limit', { p_client_hash: hash, p_max_requests: 20 });
      if (limitError) return reply(503, { error: 'Rate limit unavailable' });
      if (!allowed) return reply(429, { error: 'Too many requests' });
      const { data: restaurant, error: re } = await db.from('restaurants').select('id')
        .eq('public_code', code).eq('is_published', true).maybeSingle();
      if (re) return reply(503, { error: 'Menu lookup failed' });
      if (!restaurant) return reply(404, { error: 'Menu not found' });
      const { data: dish, error: de } = await db.from('menu_items').select('id,active_model_id')
        .eq('restaurant_id', restaurant.id).eq('id', itemId).eq('is_available', true).eq('is_archived', false).maybeSingle();
      if (de) return reply(503, { error: 'Dish lookup failed' });
      if (!dish?.active_model_id) return reply(404, { error: 'Model not found' });
      const { data: model, error: me } = await db.from('models').select('glb_path,usdz_path')
        .eq('restaurant_id', restaurant.id).eq('item_id', dish.id).eq('id', dish.active_model_id)
        .eq('review_status', 'approved').maybeSingle();
      if (me) return reply(503, { error: 'Model lookup failed' });
      if (!model) return reply(404, { error: 'Model not found' });
      const prefix = `${restaurant.id}/${dish.id}/`;
      const validPath = (path: unknown, extension: string) => typeof path === 'string' && path.startsWith(prefix) &&
        path.toLowerCase().endsWith(extension) && path.slice(prefix.length).length > extension.length &&
        !/[\\?#]/.test(path) && !path.includes('..') && !path.slice(prefix.length).includes('/');
      if (!validPath(model.glb_path, '.glb') || (model.usdz_path && !validPath(model.usdz_path, '.usdz'))) {
        return reply(500, { error: 'Invalid model path' });
      }
      const paths = [model.glb_path, ...(model.usdz_path ? [model.usdz_path] : [])];
      const { data: signed, error: se } = await db.storage.from('models').createSignedUrls(paths, 900);
      if (se || !signed?.[0]?.signedUrl || (model.usdz_path && !signed?.[1]?.signedUrl)) {
        return reply(503, { error: 'Could not authorize model' });
      }
      return reply(200, { glb_url: signed[0].signedUrl, usdz_url: signed[1]?.signedUrl ?? null, expires_at: Date.now() + 900000 });
    } catch {
      return reply(400, { error: 'Invalid request' });
    }
  };
}
