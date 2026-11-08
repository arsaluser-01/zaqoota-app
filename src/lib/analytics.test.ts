import { describe, expect, it, vi } from 'vitest';
import { emitMenuEvent } from './analytics';
describe('QR table analytics', () => {
  it('sends free-form labels as text instead of casting them to UUID', async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    await emitMenuEvent({ rpc }, 'pilot', 'menu_open', ' 4 ', null);
    expect(rpc).toHaveBeenCalledWith('log_menu_event', { p_code: 'pilot', p_event: 'menu_open', p_table_context: '4', p_item: null });
  });
  it('preserves managed table IDs and item IDs without adding user identity', async () => {
    const rpc = vi.fn().mockResolvedValue({});
    await emitMenuEvent({ rpc }, 'pilot', 'item_view', '10000000-0000-4000-8000-000000000001', 42);
    expect(rpc.mock.calls[0][1]).toEqual({ p_code: 'pilot', p_event: 'item_view', p_table_context: '10000000-0000-4000-8000-000000000001', p_item: '42' });
  });
  it('bounds labels and isolates network failures', async () => {
    const rpc = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(emitMenuEvent({ rpc }, 'pilot', 'menu_open', '\u0000' + 'a'.repeat(100), null)).resolves.toBeUndefined();
    expect(rpc.mock.calls[0][1].p_table_context).toHaveLength(64);
  });
});
