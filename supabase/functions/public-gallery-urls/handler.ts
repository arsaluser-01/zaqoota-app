type Database = { from: (table: string) => any; rpc: (name: string, args: any) => any; storage: any };
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};
const response = (status: number, value: unknown) => new Response(JSON.stringify(value), { status, headers: cors });
const digest = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))))
  .map(byte => byte.toString(16).padStart(2, '0')).join('');

// The privileged client stays server-side. Publication and dish visibility must
// be checked here because the service client bypasses table RLS.
export function createGalleryHandler(db: Database) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return response(405, { error: 'Method not allowed' });
    try {
      if (Number(req.headers.get('content-length') || 0) > 2048) return response(413, { error: 'Request too large' });
      const raw = await req.text();
      if (raw.length > 2048) return response(413, { error: 'Request too large' });
      const body = JSON.parse(raw);
      const code = body?.p_code, itemId = body?.item_id;
      if (typeof code !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(code) || typeof itemId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(itemId)) {
        return response(400, { error: 'Invalid parameters' });
      }
      const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') ||
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
      const { data: allowed, error: limitError } = await db.rpc('check_gallery_rate_limit', {
        p_client_hash: await digest(ip), p_max_requests: 20,
      });
      if (limitError) return response(503, { error: 'Rate limit unavailable' });
      if (!allowed) return response(429, { error: 'Too many requests' });
      const { data: restaurant, error: restaurantError } = await db.from('restaurants').select('id')
        .eq('public_code', code).eq('is_published', true).maybeSingle();
      if (restaurantError) return response(500, { error: 'Restaurant lookup failed' });
      if (!restaurant) return response(404, { error: 'Menu not found' });
      const { data: item, error: itemError } = await db.from('menu_items').select('id')
        .eq('id', itemId).eq('restaurant_id', restaurant.id)
        .eq('is_available', true).eq('is_archived', false).maybeSingle();
      if (itemError) return response(500, { error: 'Dish lookup failed' });
      if (!item) return response(404, { error: 'Dish not found' });
      const { data: photos, error: photosError } = await db.from('item_photos').select('id,storage_path,sort_order')
        .eq('restaurant_id', restaurant.id).eq('item_id', item.id).order('sort_order').limit(10);
      if (photosError) return response(500, { error: 'Gallery lookup failed' });
      if (!photos?.length) return response(200, { photos: [] });
      const prefix = `${restaurant.id}/${item.id}/`;
      if (photos.some((photo: any) => typeof photo.storage_path !== 'string' || !photo.storage_path.startsWith(prefix))) {
        return response(500, { error: 'Invalid gallery path' });
      }
      const { data: signed, error: signError } = await db.storage.from('item-photos')
        .createSignedUrls(photos.map((photo: any) => photo.storage_path), 900);
      if (signError) return response(500, { error: 'Could not authorize gallery' });
      return response(200, { photos: photos.map((photo: any, index: number) => ({
        id: photo.id, sort_order: photo.sort_order, url: signed?.[index]?.signedUrl ?? null,
      })) });
    } catch {
      return response(400, { error: 'Invalid request' });
    }
  };
}
