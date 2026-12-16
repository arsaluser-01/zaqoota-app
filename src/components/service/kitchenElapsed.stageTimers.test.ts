import { describe, expect, it } from 'vitest';
import { kitchenElapsed } from './kitchenElapsed';

const placed = '2026-12-17T01:00:00Z';
const confirmed = '2026-12-17T01:15:00Z';
const served = '2026-12-17T01:19:30Z';
const now = (time: string) => Date.parse(time);
const pending = { status: 'submitted' as const, created_at: placed, confirmed_at: null, served_at: null, cancelled_at: null };
const serving = { ...pending, status: 'confirmed' as const, confirmed_at: confirmed };

describe('kitchen ticket stage timers', () => {
  it('drops the 15-minute confirmation wait when starting the serving clock', () => {
    expect(kitchenElapsed(pending, now(confirmed))).toEqual({ text: '15:00', tone: 'late', label: 'Awaiting confirmation' });
    expect(kitchenElapsed(serving, now(confirmed))).toEqual({ text: '00:00', tone: 'fresh', label: 'Since confirmation' });
    expect(kitchenElapsed(serving, now('2026-12-17T01:15:42Z'))?.text).toBe('00:42');
  });

  it('calculates urgency using only the current stage at both thresholds', () => {
    expect(kitchenElapsed(serving, now('2026-12-17T01:20:59Z'))?.tone).toBe('fresh');
    expect(kitchenElapsed(serving, now('2026-12-17T01:21:00Z'))?.tone).toBe('watch');
    expect(kitchenElapsed(serving, now('2026-12-17T01:27:00Z'))?.tone).toBe('late');
  });

  it('freezes serving duration after serving even when the clock advances', () => {
    const complete = { ...serving, status: 'served' as const, served_at: served };
    const expected = { text: '04:30', tone: 'finished', label: 'From confirmed to served' };
    expect(kitchenElapsed(complete, now(served))).toEqual(expected);
    expect(kitchenElapsed(complete, now('2026-12-17T02:10:00Z'))).toEqual(expected);
  });

  it('ends cancellation in the stage the ticket was actually in', () => {
    const cancelled = { ...pending, status: 'cancelled' as const, cancelled_at: served };
    expect(kitchenElapsed(cancelled, now(served))?.text).toBe('19:30');
    expect(kitchenElapsed({ ...cancelled, confirmed_at: confirmed }, now(served))?.text).toBe('04:30');
  });

  it('does not substitute placement time or show a negative/invalid interval', () => {
    for (const confirmed_at of [null, '', 'bad', '2026-12-17T00:59:59Z', '2026-12-17T01:20:00Z']) {
      expect(kitchenElapsed({ ...serving, confirmed_at }, now(served))).toBeNull();
    }
    expect(kitchenElapsed({ ...serving, status: 'served', served_at: null }, now(served))).toBeNull();
  });
});
