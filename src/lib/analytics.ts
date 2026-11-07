import { LogEventType } from '../types/menu';
type Client = { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<unknown> };
export async function emitMenuEvent(client: Client, code: string, event: LogEventType,
  table: string | null, item: string | number | null): Promise<void> {
  const context = table?.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 64) || null;
  try {
    await client.rpc('log_menu_event', { p_code: code, p_event: event, p_table_context: context,
      p_item: item == null ? null : String(item) });
  } catch { /* Optional analytics must never prevent menu access. */ }
}
