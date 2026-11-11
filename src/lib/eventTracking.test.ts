import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { recordMenuEvent } from './eventTracking';
describe('table-context event recording', () => {
  it.each(['4', 'Patio A', '13572345-1234-4123-8123-123456789abc', null])('preserves context %s using the text-context RPC', async table => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    await recordMenuEvent({ rpc } as unknown as SupabaseClient, 'restaurant', 'item_view', table, 'dish');
    expect(rpc).toHaveBeenCalledExactlyOnceWith('log_menu_event', { p_code: 'restaurant', p_event: 'item_view', p_table_context: table, p_item: 'dish' });
  });
  it('keeps demo and missing configuration offline', async () => {
    const rpc = vi.fn(); await recordMenuEvent({ rpc } as unknown as SupabaseClient, 'DeMo', 'menu_open', null);
    await recordMenuEvent(null, 'restaurant', 'menu_open', null); expect(rpc).not.toHaveBeenCalled();
  });
  it('never throws a transport failure into the customer flow', async () => {
    const rpc = vi.fn().mockRejectedValue(Error('offline'));
    await expect(recordMenuEvent({ rpc } as unknown as SupabaseClient, 'restaurant', 'ar_failed', '4')).resolves.toBeUndefined();
  });
});
