import type { TableOrderBatch } from '../../lib/tableOrders';

type Timing = Pick<TableOrderBatch, 'created_at' | 'status' | 'confirmed_at' | 'served_at' | 'cancelled_at'>;

export function kitchenElapsed(order: Timing, now: number) {
  const placed = Date.parse(order.created_at);
  // A confirmed order starts a new clock. Never fall back to placed time
  // for the serving stage: an old total would look like kitchen delay.
  const requiresConfirmation = order.status === 'confirmed' || order.status === 'served';
  const afterConfirmation = requiresConfirmation || (order.status === 'cancelled' && order.confirmed_at != null);
  const start = afterConfirmation ? Date.parse(order.confirmed_at ?? '') : placed;
  const finished = order.status === 'served' || order.status === 'cancelled';
  const end = finished ? Date.parse((order.status === 'served' ? order.served_at : order.cancelled_at) ?? '') : now;
  if (![placed, start, end, now].every(Number.isFinite) || start < placed || end < start || end > now) return null;

  const seconds = Math.floor((end - start) / 1000);
  const minutes = Math.floor(seconds / 60);
  const text = `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const label = order.status === 'served' ? 'From confirmed to served'
    : order.status === 'cancelled' ? (afterConfirmation ? 'From confirmed to cancelled' : 'From placed to cancelled')
    : afterConfirmation ? 'Since confirmation' : 'Awaiting confirmation';
  const tone = finished ? 'finished' : minutes >= 12 ? 'late' : minutes >= 6 ? 'watch' : 'fresh';
  return { text, tone, label };
}
