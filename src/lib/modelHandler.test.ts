import { describe, expect, it, vi } from 'vitest';
import { createModelHandler } from '../../supabase/functions/public-model-urls/handler';
const rid = '10000000-0000-4000-8000-000000000001', iid = '20000000-0000-4000-8000-000000000002';
function setup(overrides: { published?: boolean; available?: boolean; archived?: boolean; foreign?: boolean; approved?: boolean; path?: string; active?: string | null; signError?: boolean } = {}) {
  const rows: Record<string, any[]> = {
    restaurants: [{ id: rid, public_code: 'pilot', is_published: overrides.published ?? true }],
    menu_items: [{ id: iid, restaurant_id: overrides.foreign ? 'other' : rid, active_model_id: overrides.active === undefined ? 'active' : overrides.active,
      is_available: overrides.available ?? true, is_archived: overrides.archived ?? false }],
    models: [{ id: 'active', restaurant_id: rid, item_id: iid, review_status: overrides.approved === false ? 'rejected' : 'approved',
      glb_path: overrides.path ?? `${rid}/${iid}/preview.glb`, usdz_path: `${rid}/${iid}/preview.usdz` }],
  };
  const sign = vi.fn().mockResolvedValue(overrides.signError ? { error: { message: 'failed' } } : {
    data: [{ signedUrl: 'https://example.test/preview.glb?token=temporary' }, { signedUrl: 'https://example.test/preview.usdz?token=temporary' }],
  });
  const db = { rpc: vi.fn().mockResolvedValue({ data: { status: 'allowed' } }), storage: { from: vi.fn().mockReturnValue({ createSignedUrls: sign }) },
    from: (table: string) => {
      let filtered = rows[table].map(row => table === 'menu_items' ? { ...row,
        restaurant: rows.restaurants.find(r => r.id === row.restaurant_id),
        model: rows.models.find(m => m.id === row.active_model_id && m.restaurant_id === row.restaurant_id && m.item_id === row.id) } : row);
      const query = { select: () => query, eq: (key: string, value: unknown) => { filtered = filtered.filter(row => key.split('.').reduce((v, k) => v?.[k], row) === value); return query; },
        maybeSingle: async () => ({ data: filtered[0] ?? null, error: null }) };
      return query;
    } };
  const call = () => createModelHandler(db, { ipHeader: 'x-real-ip', secret: 'x'.repeat(32) })(new Request('https://example.test/model', {
    method: 'POST', headers: { 'x-real-ip': '192.0.2.1' }, body: JSON.stringify({ session_token: rid, p_code: 'pilot', item_id: iid, glb_path: 'attacker/ignored.glb' }),
  }));
  return { call, sign };
}
describe('customer model authorization', () => {
  for (const [name, fixture] of [ ['draft', { published: false }], ['unavailable', { available: false }],
    ['archived', { archived: true }], ['foreign', { foreign: true }], ['unapproved', { approved: false }], ['inactive', { active: null }] ] as const) {
    it(`does not sign a ${name} model`, async () => {
      const { call, sign } = setup(fixture);
      expect((await call()).status).toBe(404);
      expect(sign).not.toHaveBeenCalled();
    });
  }
  it('signs only the database-selected active model and iOS companion for 900 seconds', async () => {
    const { call, sign } = setup();
    const response = await call();
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.glb_url).toContain('preview.glb'); expect(result.usdz_url).toContain('preview.usdz');
    expect(result.expires_at).toBeGreaterThan(Date.now() + 890000);
    expect(sign).toHaveBeenCalledWith([`${rid}/${iid}/preview.glb`, `${rid}/${iid}/preview.usdz`], 900);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it('rejects foreign, traversal, absolute and wrong-format paths', async () => {
    for (const path of ['other/dish/file.glb', `${rid}/${iid}/../file.glb`, 'https://example.test/file.glb', `${rid}/${iid}/file.html`]) {
      const { call, sign } = setup({ path });
      expect((await call()).status).toBe(500); expect(sign).not.toHaveBeenCalled();
    }
  });
  it('does not return a partial result on signing failure', async () => {
    expect((await setup({ signError: true }).call()).status).toBe(503);
  });
});
