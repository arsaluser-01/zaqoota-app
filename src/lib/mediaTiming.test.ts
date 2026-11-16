import { describe, expect, it, vi } from 'vitest';
import { withMediaTiming } from '../../supabase/functions/_shared/mediaTiming';

describe('staging media timing', () => {
  it('does not wrap the production handler or expose timing headers when disabled', async () => {
    const db = {}, handler = vi.fn().mockResolvedValue(new Response('ok'));
    const factory = vi.fn().mockReturnValue(handler);
    expect(withMediaTiming(db, factory, false)).toBe(handler);
    expect(factory).toHaveBeenCalledWith(db);
  });
  it('times awaited builders without leaking tokens or changing body/status/cache policy', async () => {
    const db = { rpc: vi.fn().mockResolvedValue({data:'private-token'}), from: () => {
      const q: any = { select: () => q, eq: () => q, maybeSingle: () => q, then: (resolve: any) => Promise.resolve({data:'private-path'}).then(resolve) }; return q;
    }, storage: {from: () => ({createSignedUrls: vi.fn().mockResolvedValue({data:'private-url'})})} };
    const response = await withMediaTiming(db, observed => async () => {
      await observed.rpc('admit_traffic_media', {token:'secret'});
      await observed.from('menu_items').select('id').eq('id','private').maybeSingle();
      await observed.storage.from('models').createSignedUrls(['private'], 900);
      return new Response('{"ok":true}', {status:200,headers:{'Cache-Control':'no-store'}});
    }, true)(new Request('https://example.test'));
    expect(await response.text()).toBe('{"ok":true}');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const timing = response.headers.get('server-timing')!;
    for (const name of ['admission_rpc','db_menu_items','storage_sign','edge_total','edge_other']) expect(timing).toContain(name+';dur=');
    expect(timing).not.toMatch(/private|secret/);
  });
});
