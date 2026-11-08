export interface ModelReadinessTiming { downloadMs: number; postDownloadMs: number }
/** Resource duration is observable even when detailed cross-origin timing is redacted.
 * The second interval includes decoding/GPU work; it is not a pure rendering benchmark.
 */
export function modelReadinessTiming(entries: Pick<PerformanceResourceTiming, 'duration' | 'responseEnd'>[], readyAt: number): ModelReadinessTiming | null {
  const entry = entries.at(-1);
  if (!entry || !Number.isFinite(entry.duration) || !Number.isFinite(entry.responseEnd) ||
    entry.duration < 0 || entry.responseEnd <= 0 || entry.responseEnd > readyAt) return null;
  return { downloadMs: Math.round(entry.duration), postDownloadMs: Math.round(readyAt - entry.responseEnd) };
}
