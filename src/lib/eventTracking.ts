import type { SupabaseClient } from '@supabase/supabase-js';
import type { LogEventType } from '../types/menu';
/** Non-blocking telemetry. The deployed text-context RPC accepts both table labels and UUIDs. */
export async function recordMenuEvent(client: Pick<SupabaseClient, 'rpc'> | null, code: string, event: LogEventType, table: string | null, item: string | number | null = null): Promise<void> {
  if (!client || code.toLowerCase() === 'demo') return;
  try {
    await client.rpc('log_menu_event', { p_code: code, p_event: event, p_table_context: table, p_item: item === null ? null : String(item) });
  } catch { /* Analytics must never interrupt browsing. */ }
}
