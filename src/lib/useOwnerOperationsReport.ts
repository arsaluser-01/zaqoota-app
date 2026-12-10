import { useEffect, useState } from 'react';
import { fetchOwnerOperationsAnalytics, type OwnerOperationsReport } from './ownerOperationsAnalytics';

type Settled = { key: string; report: OwnerOperationsReport | null; error: boolean };

/** One scoped, abortable request per venue, range and explicit operations retry. */
export function useOwnerOperationsReport(restaurantId: string, days: 7 | 30, revision: number) {
  const key = JSON.stringify([restaurantId, days, revision]);
  const [result, setResult] = useState<Settled | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetchOwnerOperationsAnalytics(restaurantId, days, controller.signal)
      .then(report => {
        if (!controller.signal.aborted) setResult({ key, report, error: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, report: null, error: true });
      });
    return () => controller.abort();
  }, [restaurantId, days, key]);
  return result?.key === key
    ? { report: result.report, error: result.error, loading: false }
    : { report: null, error: false, loading: true };
}
