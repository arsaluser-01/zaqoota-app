import type { TableOrderBatch } from '../../lib/tableOrders';

type Timing = Pick<TableOrderBatch, 'created_at' | 'status' | 'served_at' | 'cancelled_at'>;

export function kitchenElapsed(order: Timing, now: number) {
  const start = Date.parse(order.created_at);
  const finished = order.status === 'served' || order.status === 'cancelled';
  const end = finished ? Date.parse((order.status === 'served' ? order.served_at : order.cancelled_at) ?? '') : now;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start || end > now) return null;
  const seconds = Math.floor((end - start) / 1000);
  const minutes = Math.floor(seconds / 60);
  const text = `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  if (finished) return { text, tone: 'finished', label: order.status === 'served' ? 'Until served' : 'Until cancelled' };
  if (minutes >= 12) return { text, tone: 'late', label: 'Long wait' };
  if (minutes >= 6) return { text, tone: 'watch', label: 'Waiting' };
  return { text, tone: 'fresh', label: 'Elapsed' };
}
