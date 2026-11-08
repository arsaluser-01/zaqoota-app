// Usage: node scripts/pilot-smoke.mjs [menu-code] [production-origin]
// Uses existing browser-safe VITE_* settings; never prints keys or signed URLs.
// Gallery/model requests increment the backend's normal rate-limit counters.
// Does not call log_event, upload assets, or mutate restaurant/menu records.
import assert from 'node:assert/strict';
import { loadEnv } from 'vite';

const env = loadEnv('production', process.cwd(), 'VITE_');
const base = env.VITE_SUPABASE_URL?.replace(/\/+$/, '');
const key = env.VITE_SUPABASE_ANON_KEY;
const code = process.argv[2];
const origin = process.argv[3] ? new URL(process.argv[3]).origin : null;
assert(base && key && code, 'Supply VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and a menu code.');
assert(!key.startsWith('sb_secret_'), 'Use a browser-safe key.');
if (key.split('.').length === 3) {
  const claims = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
  assert.equal(claims.role, 'anon', 'Only a browser-safe anon JWT may be used.');
}
const headers = { apikey: key, 'Content-Type': 'application/json' };
if (key.split('.').length === 3) headers.Authorization = `Bearer ${key}`;
const results = [];
let failed = false;
async function check(name, run) {
  try {
    const detail = await run();
    results.push({ name, status: 'PASS', ...detail });
  } catch {
    // Avoid echoing transport errors that could include signed URLs.
    results.push({ name, status: 'FAIL' });
    failed = true;
  }
}
async function request(path, body, method = body === undefined ? 'GET' : 'POST') {
  const res = await fetch(`${base}${path}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => null);
  return { res, data };
}
async function assetStatus(url) {
  const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(20000) });
  await res.body?.cancel();
  return res.status;
}
let menu;
await check('published-menu', async () => {
  const { res, data } = await request('/rest/v1/rpc/get_public_menu', { p_code: code });
  assert.equal(res.status, 200);
  assert(data?.restaurant && Array.isArray(data.items) && Array.isArray(data.categories));
  menu = data;
  return { categories: data.categories.length, items: data.items.length, promotions: data.promotions?.length ?? 0 };
});
await check('unknown-menu-hidden', async () => {
  const { res, data } = await request('/rest/v1/rpc/get_public_menu', { p_code: 'stage1-does-not-exist' });
  assert.equal(res.status, 200);
  assert.equal(data, null);
});
for (const table of ['restaurants', 'restaurant_members', 'categories', 'menu_items', 'item_photos', 'models', 'promotions', 'menu_events']) {
  await check(`anonymous-table-denied:${table}`, async () => {
    const column = table === 'restaurant_members' ? 'restaurant_id' : 'id';
    const { res, data } = await request(`/rest/v1/${table}?select=${column}&limit=1`);
    const deniedByGrant = [401, 403].includes(res.status) && data?.code === '42501';
    assert(deniedByGrant || (res.status === 200 && Array.isArray(data) && data.length === 0));
    return { httpStatus: res.status };
  });
}
await check('gallery-cors', async () => {
  const res = await fetch(`${base}/functions/v1/public-gallery-urls`, {
    method: 'OPTIONS', headers: { Origin: origin ?? 'http://localhost:3000', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'apikey,content-type' },
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(res.status, 204);
  assert(['*', origin ?? 'http://localhost:3000'].includes(res.headers.get('access-control-allow-origin')));
});
await check('gallery-invalid-input', async () => {
  const { res } = await request('/functions/v1/public-gallery-urls', { p_code: code, item_id: 'not-a-uuid' });
  assert.equal(res.status, 400);
});
if (menu?.items[0]) await check('gallery-unknown-menu-hidden', async () => {
  const { res } = await request('/functions/v1/public-gallery-urls', { p_code: 'stage1-does-not-exist', item_id: String(menu.items[0].id) });
  assert.equal(res.status, 404);
});
const galleryItem = menu?.items.find(item => item.photos?.length);
if (galleryItem) {
  await check('published-gallery-signed-media', async () => {
    const { res, data } = await request('/functions/v1/public-gallery-urls', { p_code: code, item_id: String(galleryItem.id) });
    assert.equal(res.status, 200);
    assert(data?.photos?.length > 0);
    for (const photo of data.photos) {
      const url = new URL(photo.url);
      assert.equal(url.origin, new URL(base).origin);
      assert(url.pathname.startsWith('/storage/v1/object/sign/item-photos/'));
      assert.equal(await assetStatus(url.href), 200);
    }
    return { photos: data.photos.length };
  });
  await check('gallery-object-not-public', async () => {
    const path = galleryItem.photos[0].storage_path.replace(/^item-photos\//, '');
    const status = await assetStatus(`${base}/storage/v1/object/public/item-photos/${path}`);
    assert([400, 401, 403, 404].includes(status));
    return { httpStatus: status };
  });
} else results.push({ name: 'gallery-fixtures', status: 'SKIP', reason: 'No published dish with gallery records.' });
const poster = menu?.items.find(item => item.poster_path);
const modelItem = menu?.items.find(item => item.glb_path);
if (modelItem) await check('published-model-private-delivery', async () => {
  const { res, data } = await request('/functions/v1/public-model-urls', { p_code: code, item_id: String(modelItem.id) });
  assert.equal(res.status, 200);
  for (const value of [data.glb_url, data.usdz_url].filter(Boolean)) {
    const url = new URL(value);
    assert.equal(url.origin, new URL(base).origin);
    assert(url.pathname.startsWith('/storage/v1/object/sign/models/'));
    assert.equal(await assetStatus(value), 200);
  }
  assert(data.expires_at > Date.now());
  const path = modelItem.glb_path.replace(/^models\//, '');
  assert([400, 401, 403, 404].includes(await assetStatus(`${base}/storage/v1/object/public/models/${path}`)));
});
if (poster) await check('public-cover-media', async () => {
  const path = poster.poster_path.replace(/^posters\//, '');
  assert.equal(await assetStatus(`${base}/storage/v1/object/public/posters/${path}`), 200);
});
if (origin) {
  for (const path of [`/m/${encodeURIComponent(code)}`, ...(menu?.items[0] ? [`/m/${encodeURIComponent(code)}/item/${encodeURIComponent(menu.items[0].id)}`] : []), '/owner', '/reset-password']) {
    await check(`deployed-spa-route:${path}`, async () => {
      const res = await fetch(`${origin}${path}`, { signal: AbortSignal.timeout(20000) });
      assert.equal(res.status, 200);
      const html = await res.text();
      assert(html.includes('id="root"') && /<script[^>]+type="module"/.test(html));
      return { httpStatus: res.status };
    });
  }
}
console.log(JSON.stringify({ checkedAt: new Date().toISOString(), origin, code, results, failed }, null, 2));
if (failed) process.exitCode = 1;
