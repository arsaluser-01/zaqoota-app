import { useEffect, useRef, useState } from 'react';
import { AnalyticsDays, AnalyticsResult, fetchOwnerAnalytics } from './ownerAnalytics';
export type AnalyticsRequestState = { key: string; status: 'loading' } | { key: string; status: 'settled'; result: AnalyticsResult };
/** The key gate also hides the previous report during the render before effect cleanup runs. */
export function useOwnerAnalytics(restaurantId: string, days: AnalyticsDays, revision: number) {
  const key = JSON.stringify([restaurantId, days, revision]);
  const [state, setState] = useState<AnalyticsRequestState>({ key: '', status: 'loading' });
  const sequence = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    const current = ++sequence.current;
    setState({ key, status: 'loading' });
    void fetchOwnerAnalytics(restaurantId, days, controller.signal).then(result => {
      if (!controller.signal.aborted && current === sequence.current) setState({ key, status: 'settled', result });
    });
    return () => { controller.abort(); };
  }, [key, restaurantId, days]);
  return state.key === key ? state : { key, status: 'loading' as const };
}
