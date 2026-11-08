import { describe, expect, it } from 'vitest';
import { modelReadinessTiming } from './modelTimings';
describe('model readiness measurements', () => {
  it('reports transfer and post-download readiness separately', () => {
    expect(modelReadinessTiming([{ duration: 1000, responseEnd: 1500 }], 1800)).toEqual({ downloadMs: 1000, postDownloadMs: 300 });
  });
  it('uses the latest matching resource after retry, including a cache hit', () => {
    expect(modelReadinessTiming([{ duration: 1000, responseEnd: 1500 }, { duration: 0, responseEnd: 1900 }], 2000)).toEqual({ downloadMs: 0, postDownloadMs: 100 });
  });
  it('does not invent measurements when timing is missing or invalid', () => {
    expect(modelReadinessTiming([], 2000)).toBeNull();
    expect(modelReadinessTiming([{ duration: 1, responseEnd: 0 }], 2000)).toBeNull();
    expect(modelReadinessTiming([{ duration: 1, responseEnd: 3000 }], 2000)).toBeNull();
  });
});
