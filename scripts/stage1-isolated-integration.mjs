// Token-protected fixture broker is provisioned separately and disabled after use.
// Input is {token}; never print credentials, access tokens or signed URLs.
import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { loadEnv } from 'vite';
const { token } = JSON.parse(fs.readFileSync(0, 'utf8'));
const env = loadEnv('production', process.cwd(), 'VITE_');
const base = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_ANON_KEY;
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
const results = [];
const must = (condition, name) => { results.push({ name, passed: Boolean(condition) }); if (!condition) throw new Error(name); };
const ok = (result, name) => { must(!result.error, name); return result.data; };
const broker = async operation => {
  const res = await fetch(`${base}/functions/v1/stage1-isolated-fixtures`, {
    method: 'POST', headers: { ...headers, 'x-stage1-token': token }, body: JSON.stringify({ operation }), signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`Fixture ${operation} failed (${res.status})`);
  return res.json();
};
const media = async (endpoint, code, itemId) => {
  const res = await fetch(`${base}/functions/v1/${endpoint}`, { method: 'POST', headers,
    body: JSON.stringify({ p_code: code, item_id: itemId }), signal: AbortSignal.timeout(30000) });
  return { status: res.status, body: await res.json() };
};
const head = async url => (await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(30000) })).status;
function triangleGlb() {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const json = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, buffers: [{ byteLength: 36 }],
    bufferViews: [{ buffer: 0, byteLength: 36, target: 34962 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], nodes: [{ mesh: 0 }], scenes: [{ nodes: [0] }], scene: 0 }));
  const padded = Math.ceil(json.length / 4) * 4;
  const output = Buffer.alloc(12 + 8 + padded + 8 + 36);
  output.write('glTF'); output.writeUInt32LE(2, 4); output.writeUInt32LE(output.length, 8);
  output.writeUInt32LE(padded, 12); output.writeUInt32LE(0x4e4f534a, 16); output.fill(32, 20, 20 + padded); json.copy(output, 20);
  output.writeUInt32LE(36, 20 + padded); output.writeUInt32LE(0x004e4942, 24 + padded);
  Buffer.from(positions.buffer).copy(output, 28 + padded);
  return output;
}
function triangleUsdz() {
  const name = Buffer.from('model.usda');
  const data = Buffer.from('#usda 1.0\n(defaultPrim = "Root"\nmetersPerUnit = 1\nupAxis = "Y")\ndef Xform "Root" {\n def Mesh "Triangle" {\n int[] faceVertexCounts = [3]\n int[] faceVertexIndices = [0,1,2]\n point3f[] points = [(0,0,0),(1,0,0),(0,1,0)]\n }\n}\n');
  let crc = 0xffffffff;
  for (const byte of data) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
  crc = (crc ^ 0xffffffff) >>> 0;
  const extra = 64 - 30 - name.length;
  const local = Buffer.alloc(64); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4);
  local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26); local.writeUInt16LE(extra, 28); name.copy(local, 30);
  local.writeUInt16LE(0x1986, 30 + name.length); local.writeUInt16LE(extra - 4, 32 + name.length);
  const central = Buffer.alloc(46 + name.length); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
  central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(name.length, 28); name.copy(central, 46);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length, 12); end.writeUInt32LE(local.length + data.length, 16);
  return Buffer.concat([local, data, central, end]);
}
let setupAttempted = false, failed = false;
try {
  setupAttempted = true;
  const fixture = await broker('setup');
  const clients = fixture.users.map(user => createClient(base, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${user.access_token}` } } }));
  const records = [];
  for (const [i, client] of clients.entries()) {
    const suffix = i ? 'b' : 'a';
    const rid = ok(await client.rpc('create_restaurant', { p_name: `Stage 1 isolated verification ${suffix}`, p_slug: `${fixture.run_id}-${suffix}` }), `owner-${suffix}: create restaurant`);
    const restaurant = ok(await client.from('restaurants').select('id,public_code').eq('id', rid).single(), `owner-${suffix}: read restaurant`);
    const category = ok(await client.from('categories').insert({ restaurant_id: rid, name: 'Fixture category', sort_order: 0 }).select().single(), `owner-${suffix}: create category`);
    const dish = ok(await client.from('menu_items').insert({ restaurant_id: rid, category_id: category.id, name: 'Disposable fixture dish', price: 100, is_available: true }).select().single(), `owner-${suffix}: create dish`);
    records.push({ rid, category, dish, code: restaurant.public_code });
  }
  const [a, b] = clients, [ra, rb] = records;
  must(ok(await a.from('menu_items').select('id').eq('restaurant_id', rb.rid), 'foreign read query').length === 0, 'foreign dish reads hidden');
  must(!!(await a.from('menu_items').insert({ restaurant_id: rb.rid, category_id: rb.category.id, name: 'Forbidden', price: 1 })).error, 'foreign dish insert denied');
  must(ok(await a.from('menu_items').update({ price: 1 }).eq('id', rb.dish.id).select('id'), 'foreign update query').length === 0, 'foreign update affected zero rows');
  must(ok(await a.from('menu_items').delete().eq('id', rb.dish.id).select('id'), 'foreign delete query').length === 0, 'foreign delete affected zero rows');
  must(!!(await a.from('restaurant_members').insert({ restaurant_id: rb.rid, user_id: fixture.users[0].id, role: 'owner' })).error, 'self-granted foreign membership denied');
  must(!!(await a.from('menu_items').update({ category_id: rb.category.id }).eq('id', ra.dish.id)).error, 'cross-tenant category link denied');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64');
  const photoPath = `${ra.rid}/${ra.dish.id}/fixture.png`;
  ok(await a.storage.from('posters').upload(photoPath, png, { contentType: 'image/png', cacheControl: '0' }), 'cover upload');
  ok(await a.from('menu_items').update({ poster_path: photoPath }).eq('id', ra.dish.id), 'cover linkage');
  ok(await a.storage.from('item-photos').upload(photoPath, png, { contentType: 'image/png', cacheControl: '0' }), 'private gallery upload');
  ok(await a.from('item_photos').insert({ restaurant_id: ra.rid, item_id: ra.dish.id, storage_path: photoPath, sort_order: 1 }), 'gallery linkage');
  const bigPng = Buffer.alloc(5242880); png.copy(bigPng);
  ok(await a.storage.from('branding').upload(`${ra.rid}/exact-5mib.png`, bigPng, { contentType: 'image/png' }), 'branding exact 5 MiB accepted');
  must(!!(await a.storage.from('branding').upload(`${ra.rid}/too-large.png`, Buffer.alloc(5242881), { contentType: 'image/png' })).error, 'branding over 5 MiB denied');
  must(!!(await a.storage.from('branding').upload(`${ra.rid}/bad-type.html`, Buffer.from('invalid'), { contentType: 'text/html' })).error, 'branding unsupported MIME denied');
  must(!!(await a.storage.from('branding').upload(`${rb.rid}/foreign.png`, png, { contentType: 'image/png' })).error, 'cross-tenant branding upload denied');
  const glb = `${ra.rid}/${ra.dish.id}/triangle.glb`, usdz = `${ra.rid}/${ra.dish.id}/triangle.usdz`;
  ok(await a.storage.from('models').upload(glb, triangleGlb(), { contentType: 'model/gltf-binary', cacheControl: '0' }), 'owner GLB upload');
  ok(await a.storage.from('models').upload(usdz, triangleUsdz(), { contentType: 'model/vnd.usdz+zip', cacheControl: '0' }), 'owner USDZ upload');
  const published = ok(await a.rpc('publish_dish_model', { p_restaurant_id: ra.rid, p_item_id: ra.dish.id, p_glb_path: glb, p_usdz_path: usdz }), 'existing model publication RPC');
  must(published.success === true, 'model publication succeeded');
  must(!!(await b.rpc('publish_dish_model', { p_restaurant_id: ra.rid, p_item_id: ra.dish.id, p_glb_path: glb, p_usdz_path: usdz })).error, 'foreign model publication denied');
  const ownerSigned = ok(await a.storage.from('models').createSignedUrl(glb, 900), 'owner signed model inspection');
  must(await head(ownerSigned.signedUrl) === 200, 'owner signed model is readable');
  must(!!(await b.storage.from('models').createSignedUrl(glb, 900)).error, 'foreign owner model signing denied');
  for (const record of records) ok(await (record === ra ? a : b).from('restaurants').update({ is_published: true }).eq('id', record.rid), 'publish fixture menu');
  for (const endpoint of ['public-gallery-urls', 'public-model-urls']) {
    const visible = await media(endpoint, ra.code, ra.dish.id); must(visible.status === 200, `${endpoint}: visible dish allowed`);
    if (endpoint === 'public-model-urls') {
      must(await head(visible.body.glb_url) === 200, 'customer signed GLB readable');
      must(await head(visible.body.usdz_url) === 200, 'customer signed USDZ readable');
    }
    must((await media(endpoint, rb.code, ra.dish.id)).status === 404, `${endpoint}: foreign dish denied`);
    ok(await a.from('menu_items').update({ is_archived: true }).eq('id', ra.dish.id), 'archive fixture');
    must((await media(endpoint, ra.code, ra.dish.id)).status === 404, `${endpoint}: archived dish denied`);
    ok(await a.from('menu_items').update({ is_archived: false, is_available: false }).eq('id', ra.dish.id), 'make fixture unavailable');
    must((await media(endpoint, ra.code, ra.dish.id)).status === 404, `${endpoint}: unavailable dish denied`);
    ok(await a.from('menu_items').update({ is_available: true }).eq('id', ra.dish.id), 'restore fixture availability');
    ok(await a.from('restaurants').update({ is_published: false }).eq('id', ra.rid), 'unpublish fixture');
    must((await media(endpoint, ra.code, ra.dish.id)).status === 404, `${endpoint}: draft menu denied`);
    ok(await a.from('restaurants').update({ is_published: true }).eq('id', ra.rid), 'republish fixture');
  }
  if (process.env.STAGE1_REQUIRE_PRIVATE === '1') {
    must([400, 401, 403, 404].includes(await head(`${base}/storage/v1/object/public/models/${glb}`)), 'public model URL denied while bucket private');
  } else results.push({ name: 'shared model bucket private cutoff', passed: null, reason: 'Deferred until signed frontend rollout; visibility deliberately unchanged.' });
  must([400, 401, 403, 404].includes(await head(`${base}/storage/v1/object/public/item-photos/${photoPath}`)), 'public gallery URL denied');
  const menu = await fetch(`${base}/rest/v1/rpc/get_public_menu`, { method: 'POST', headers, body: JSON.stringify({ p_code: ra.code }) }).then(r => r.json());
  must(menu?.items?.length === 1, 'published fixture menu visible anonymously');
  const anonymous = createClient(base, key, { auth: { persistSession: false, autoRefreshToken: false } });
  ok(await anonymous.rpc('log_menu_event', { p_code: ra.code, p_event: 'menu_open', p_table_context: '4', p_item: null }), 'free-form table analytics accepted');
  const labelEvents = ok(await a.from('menu_events').select('id,table_label,table_id').eq('restaurant_id', ra.rid), 'owner reads fixture analytics');
  must(labelEvents.some(event => event.table_label === '4' && event.table_id === null), 'table label preserved without UUID cast');
  const table = ok(await a.from('dining_tables').insert({ restaurant_id: ra.rid, label: 'A1' }).select().single(), 'managed fixture table created');
  ok(await anonymous.rpc('log_menu_event', { p_code: ra.code, p_event: 'item_view', p_table_context: table.id, p_item: ra.dish.id }), 'managed table analytics accepted');
  const managed = ok(await a.from('menu_events').select('id,table_label,table_id').eq('restaurant_id', ra.rid).eq('table_id', table.id), 'managed table event query');
  must(managed.length === 1 && managed[0].table_label === 'A1', 'managed table resolved in the correct restaurant');
  const before = ok(await a.from('menu_events').select('id').eq('restaurant_id', ra.rid), 'event baseline count').length;
  ok(await anonymous.rpc('log_menu_event', { p_code: ra.code, p_event: 'item_view', p_table_context: '4', p_item: rb.dish.id }), 'foreign analytics request handled');
  must(ok(await a.from('menu_events').select('id').eq('restaurant_id', ra.rid), 'foreign analytics count query').length === before, 'foreign dish event not inserted');
  must(ok(await anonymous.from('menu_events').select('id').eq('restaurant_id', ra.rid), 'anonymous analytics read query').length === 0, 'anonymous analytics rows hidden');
} catch (error) {
  failed = true;
  results.push({ name: 'integration run completed', passed: false, reason: error instanceof Error ? error.message.replace(/https?:\/\/\S+/g, '[redacted]') : 'Unexpected failure' });
} finally {
  if (setupAttempted) {
    try { const cleanup = await broker('cleanup'); results.push({ name: 'fixture cleanup', passed: true, ...cleanup }); }
    catch { failed = true; results.push({ name: 'fixture cleanup', passed: false }); }
  }
}
console.log(JSON.stringify({ results, failed }, null, 2));
if (failed) process.exitCode = 1;
