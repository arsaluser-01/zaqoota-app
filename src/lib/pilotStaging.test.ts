import { describe, expect, it, vi } from 'vitest';
import { createStagingHandler, StagingConfig } from '../../supabase/functions/pilot-model-staging/handler';
const hash = async (x: string) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x))).toString('hex');
describe('manual private staging boundary', () => {
  async function setup() {
    const storage = { upload: vi.fn().mockResolvedValue({}), createSignedUrls: vi.fn().mockResolvedValue({ data: [{ signedUrl: 'original' }, { signedUrl: 'candidate' }] }) };
    const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: { glb_path: 'r/i/original.glb', review_status: 'approved' } }) };
    const db = { from: () => query, storage: { from: () => storage } };
    const config: StagingConfig = { secretHash: await hash('secret'), expiresAt: Date.now() + 60000,
      targets: { item: { modelId: 'model', originalPath: 'r/i/original.glb', candidatePath: 'r/i/pilot-0123456789abcdef.glb', bytes: 3, sha256: await hash('glb') } } };
    const request = (body = 'glb', token = 'secret') => new Request('https://example.test/stage', { method: 'PUT', headers: { 'x-preview-token': token, 'x-preview-item': 'item' }, body });
    return { db, config, storage, request };
  }
  it('is disabled without configuration and after expiry', async () => {
    const x = await setup();
    expect((await createStagingHandler(x.db, null)(x.request())).status).toBe(410);
    expect((await createStagingHandler(x.db, { ...x.config, expiresAt: 0 })(x.request())).status).toBe(410);
    expect(x.storage.upload).not.toHaveBeenCalled();
  });
  it('denies missing/wrong tokens, oversized files and bytes that were not validated', async () => {
    const x = await setup(); const handler = createStagingHandler(x.db, x.config);
    expect((await handler(x.request('glb', 'wrong'))).status).toBe(403);
    expect((await handler(x.request('long'))).status).toBe(413);
    expect((await handler(x.request('bad'))).status).toBe(400);
    expect(x.storage.upload).not.toHaveBeenCalled();
  });
  it('uploads only a pinned private copy without replacing or publishing the original', async () => {
    const x = await setup();
    expect((await createStagingHandler(x.db, x.config)(x.request())).status).toBe(200);
    expect(x.storage.upload).toHaveBeenCalledWith('r/i/pilot-0123456789abcdef.glb', expect.any(Uint8Array), { contentType: 'model/gltf-binary', upsert: false });
  });
  it('lets a separate preview capability sign only configured assets, never upload', async () => {
    const x = await setup();
    x.config.previewSecretHash = await hash('read-only');
    const handler = createStagingHandler(x.db, x.config);
    const preview = new Request('https://example.test/stage', { method: 'POST', headers: { 'x-preview-token': 'read-only' }, body: JSON.stringify({ item_id: 'item' }) });
    expect((await handler(preview)).status).toBe(200);
    expect(x.storage.upload).not.toHaveBeenCalled();
    expect((await handler(x.request('glb', 'read-only'))).status).toBe(403);
    const unknown = new Request('https://example.test/stage', { method: 'POST', headers: { 'x-preview-token': 'read-only' }, body: JSON.stringify({ item_id: 'other' }) });
    expect((await handler(unknown)).status).toBe(404);
  });
});
