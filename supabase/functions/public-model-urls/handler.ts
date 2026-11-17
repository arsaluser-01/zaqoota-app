import { admitMedia } from '../_shared/mediaAdmission.ts';
import { TrafficConfig, readTrafficBody, TrafficBodyError } from '../_shared/traffic.ts';
type Database = { from: (table: string) => any; rpc: (name: string, args: any) => any; storage: any };
const headers = { 'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const reply = (status: number, value: unknown) => new Response(JSON.stringify(value), { status, headers });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Never accept a Storage path from the caller. Only the approved active model of
// the requested visible dish may be signed by this privileged server client.
export function createModelHandler(db: Database, config: TrafficConfig = {}) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });
    try {
      const body = await readTrafficBody(req);
      const { p_code: code, item_id: itemId } = body;
      if (typeof code !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(code) || typeof itemId !== 'string' || !uuid.test(itemId)) {
        return reply(400, { error: 'Invalid parameters' });
      }
      const admission = await admitMedia(db, req, config, body, 'model');
      if (admission) return admission;
      // Composite active-model FK binds restaurant + dish + model in one SQL
      // snapshot. Admission still runs first, with unchanged session/IP limits.
      const { data: dish, error: de } = await db.from('menu_items')
        .select('id,restaurant_id,active_model_id,restaurant:restaurants!menu_items_restaurant_id_fkey!inner(id),model:models!menu_items_active_model_fk!inner(glb_path,usdz_path)')
        .eq('id', itemId).eq('is_available', true).eq('is_archived', false)
        .eq('restaurant.public_code', code).eq('restaurant.is_published', true)
        .eq('model.review_status', 'approved').maybeSingle();
      if (de) return reply(503, { error: 'Dish lookup failed' });
      if (!dish?.active_model_id) return reply(404, { error: 'Model not found' });
      const restaurant = dish.restaurant, model = dish.model;
      if (!restaurant || restaurant.id !== dish.restaurant_id || !model) return reply(404, { error: 'Model not found' });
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
