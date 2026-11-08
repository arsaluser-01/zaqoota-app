export interface StagingConfig {
  secretHash: string; previewSecretHash?: string; expiresAt: number;
  targets: Record<string, { modelId: string; name?: string; originalPath: string; candidatePath: string; bytes: number; sha256: string }>;
}
const digest = async (data: Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data as BufferSource)))
  .map(x => x.toString(16).padStart(2, '0')).join('');
const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), { status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info,x-preview-token,x-preview-item',
    'Access-Control-Allow-Methods': 'POST,PUT,OPTIONS' } });

/** Manual, expiring staging only. It cannot approve or activate models. Disabled without config. */
export function createStagingHandler(db: any, config: StagingConfig | null) {
  return async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: {
      'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info,x-preview-token,x-preview-item',
      'Access-Control-Allow-Methods': 'POST,PUT,OPTIONS' } });
    if (!config || Date.now() >= config.expiresAt) return reply(410, { error: 'Staging closed' });
    const token = req.headers.get('x-preview-token');
    if (!token) return reply(403, { error: 'Forbidden' });
    const tokenHash = await digest(new TextEncoder().encode(token));
    if (req.method === 'POST' && config.previewSecretHash && tokenHash === config.previewSecretHash) {
      try {
        const raw = await req.text(); if (raw.length > 2048) return reply(413, { error: 'Too large' });
        const target = config.targets[JSON.parse(raw).item_id];
        if (!target) return reply(404, { error: 'Unknown candidate' });
        const signed = await db.storage.from('models').createSignedUrls([target.originalPath, target.candidatePath], 900);
        if (signed.error || !signed.data?.[0]?.signedUrl || !signed.data?.[1]?.signedUrl) return reply(503, { error: 'Preview unavailable' });
        return reply(200, { original: signed.data[0].signedUrl, candidate: signed.data[1].signedUrl,
          name: target.name || 'Pilot model', expiresAt: Date.now() + 900000,
          models: Object.entries(config.targets).map(([id, value]) => ({ id, name: value.name || 'Pilot model' })) });
      } catch { return reply(400, { error: 'Invalid request' }); }
    }
    if (tokenHash !== config.secretHash) return reply(403, { error: 'Forbidden' });
    if (req.method !== 'PUT') return reply(405, { error: 'Method not allowed' });
    const target = config.targets[req.headers.get('x-preview-item') || ''];
    if (!target) return reply(403, { error: 'Unknown candidate' });
    try {
      const { data: model, error } = await db.from('models').select('glb_path,review_status').eq('id', target.modelId).maybeSingle();
      if (error || model?.review_status !== 'approved' || model.glb_path !== target.originalPath) return reply(409, { error: 'Source changed' });
      const parts = target.originalPath.split('/');
      if (parts.length !== 3 || !target.candidatePath.startsWith(`${parts[0]}/${parts[1]}/`) ||
        target.candidatePath === target.originalPath || target.candidatePath.includes('..') ||
        !/^pilot-[a-f0-9]{16}\.glb$/.test(target.candidatePath.split('/').at(-1) || '')) return reply(403, { error: 'Invalid candidate' });
      const reader = req.body?.getReader(); if (!reader) return reply(400, { error: 'Missing bytes' });
      const chunks: Uint8Array[] = []; let size = 0;
      while (true) {
        const part = await reader.read(); if (part.done) break;
        size += part.value.length;
        if (size > target.bytes || size > 52428800) { await reader.cancel(); return reply(413, { error: 'Too large' }); }
        chunks.push(part.value);
      }
      if (size !== target.bytes) return reply(400, { error: 'Invalid size' });
      const data = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.length; }
      if (await digest(data) !== target.sha256) return reply(400, { error: 'Invalid digest' });
      const storage = db.storage.from('models');
      const upload = await storage.upload(target.candidatePath, data, { contentType: 'model/gltf-binary', upsert: false });
      if (upload.error) {
        // Idempotent staging: a collision is accepted only if the exact validated bytes already exist.
        const existing = await storage.download(target.candidatePath);
        if (existing.error || !existing.data || await digest(new Uint8Array(await existing.data.arrayBuffer())) !== target.sha256) {
          return reply(503, { error: 'Could not stage model' });
        }
      }
      const signed = await storage.createSignedUrls([target.originalPath, target.candidatePath], 900);
      if (signed.error || !signed.data?.[0]?.signedUrl || !signed.data?.[1]?.signedUrl) return reply(503, { error: 'Could not sign preview' });
      return reply(200, { original: signed.data[0].signedUrl, candidate: signed.data[1].signedUrl, expiresAt: Date.now() + 900000 });
    } catch { return reply(503, { error: 'Staging failed' }); }
  };
}
