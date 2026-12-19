import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServiceQueueRefresh } from './serviceQueueRefresh';

describe('staff service queue recovery', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('recovers a stalled refresh and ignores the old result even if it ignores abort', async () => {
    let finish!: (rows: string[]) => void;
    const read = vi.fn<(signal: AbortSignal) => Promise<string[]>>()
      .mockResolvedValueOnce(['old'])
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
      .mockResolvedValue(['old', 'fresh']);
    const apply = vi.fn(() => true);
    const onFailure = vi.fn();
    const queue = createServiceQueueRefresh({ read, apply, onFailure, canRead: () => true });
    await queue.refresh();
    const stalled = queue.refresh();
    await Promise.resolve();
    await queue.refresh();
    await queue.refresh();
    expect(read).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(8000);
    await stalled;
    expect(onFailure).toHaveBeenCalledTimes(1);
    expect(read.mock.calls[1][0].aborted).toBe(true);
    expect(apply.mock.calls).toEqual([[['old']]]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(read).toHaveBeenCalledTimes(3);
    expect(apply.mock.calls).toEqual([[['old']], [['old', 'fresh']]]);
    finish(['obsolete']);
    await Promise.resolve();
    expect(apply).toHaveBeenCalledTimes(2);
    queue.stop();
  });

  it('coalesces simultaneous wakes but preserves a background poll', async () => {
    let hidden = false;
    let finish!: (value: number) => void;
    const read = vi.fn<() => Promise<number>>()
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
      .mockResolvedValue(2);
    const apply = vi.fn(() => true);
    const queue = createServiceQueueRefresh({ read, apply, onFailure: vi.fn(), canRead: background => background || !hidden });
    const first = queue.refresh();
    await Promise.resolve();
    hidden = true;
    await queue.refresh();
    await queue.refresh(true);
    await queue.refresh(true);
    expect(read).toHaveBeenCalledTimes(1);
    finish(1);
    await first;
    await vi.advanceTimersByTimeAsync(0);
    expect(apply.mock.calls).toEqual([[1], [2]]);
    queue.stop();
  });

  it('retries a failed result on demand without a duplicate scheduled read', async () => {
    const read = vi.fn().mockResolvedValueOnce('transient').mockResolvedValue('fresh');
    const apply = vi.fn(result => result === 'fresh');
    const onFailure = vi.fn();
    const queue = createServiceQueueRefresh({ read, apply, onFailure, canRead: () => true });
    await queue.refresh();
    expect(onFailure).toHaveBeenCalledTimes(1);
    await queue.refresh();
    await vi.advanceTimersByTimeAsync(5000);
    expect(read).toHaveBeenCalledTimes(2);
    queue.stop();
  });

  it('cancels pending transport and prevents stopped workspace updates and retries', async () => {
    let finish!: (value: number) => void;
    const read = vi.fn((_signal: AbortSignal) => new Promise<number>(resolve => { finish = resolve; }));
    const apply = vi.fn(() => true);
    const onFailure = vi.fn();
    const queue = createServiceQueueRefresh({ read, apply, onFailure, canRead: () => true });
    const first = queue.refresh();
    await Promise.resolve();
    await queue.refresh();
    queue.stop();
    await first;
    expect(read.mock.calls[0][0].aborted).toBe(true);
    finish(1);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(read).toHaveBeenCalledTimes(1);
    expect(apply).not.toHaveBeenCalled();
    expect(onFailure).not.toHaveBeenCalled();
  });

  it('does not apply an offline response and resumes on a reconnect wake', async () => {
    let online = true;
    let finish!: (value: number) => void;
    const read = vi.fn<() => Promise<number>>()
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
      .mockResolvedValue(2);
    const apply = vi.fn(() => true);
    const queue = createServiceQueueRefresh({ read, apply, onFailure: vi.fn(), canRead: () => online });
    const first = queue.refresh();
    await Promise.resolve();
    online = false;
    finish(1);
    await first;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(apply).not.toHaveBeenCalled();
    online = true;
    await queue.refresh();
    expect(apply.mock.calls).toEqual([[2]]);
    queue.stop();
  });
});
