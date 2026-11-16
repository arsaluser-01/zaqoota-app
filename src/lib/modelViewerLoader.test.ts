import {describe, expect, it, vi} from 'vitest';
import {createModelViewerLoader} from './modelViewerLoader';
describe('viewer chunk preparation', () => {
  it('does no work until requested and deduplicates concurrent dish preparation', async () => {
    const load = vi.fn().mockResolvedValue({}); const prepare = createModelViewerLoader(load, () => false);
    expect(load).not.toHaveBeenCalled();
    await Promise.all([prepare(), prepare()]); expect(load).toHaveBeenCalledTimes(1);
  });
  it('allows retry after chunk failure and skips a registered viewer', async () => {
    const load = vi.fn().mockRejectedValueOnce(Error('offline')).mockResolvedValue({});
    const prepare = createModelViewerLoader(load, () => false);
    await expect(prepare()).rejects.toThrow('offline'); await prepare(); expect(load).toHaveBeenCalledTimes(2);
    await createModelViewerLoader(load, () => true)(); expect(load).toHaveBeenCalledTimes(2);
  });
});
