import type { AnalyticsDay, AnalyticsMetric } from './ownerAnalytics';
import type { OwnerOperationsReport, ServiceKindMetric } from './ownerOperationsAnalytics';

export const analyticsOrderStates = [
  { key: 'submitted', label: 'Submitted', color: 'bg-[#AF782B] dark:bg-[#DBAD67]' },
  { key: 'confirmed', label: 'Confirmed', color: 'bg-[#50798A] dark:bg-[#80AFBC]' },
  { key: 'served', label: 'Served', color: 'bg-[#4A6651] dark:bg-[#8BB697]' },
  { key: 'cancelled', label: 'Cancelled', color: 'bg-[#925957] dark:bg-[#D69A98]' },
] as const;

export const analyticsServiceNames: Record<ServiceKindMetric['kind'], string> = {
  waiter: 'Call waiter', bill: 'Ask for bill', water: 'Ask for water', assistance: 'Assistance',
};

export function activityPeak(daily: readonly AnalyticsDay[], metric: AnalyticsMetric) {
  const count = daily.reduce((max, day) => Math.max(max, day[metric]), 0);
  return count > 0 ? { count, dates: daily.filter(day => day[metric] === count).map(day => day.date) } : null;
}

export function orderShares(orders: OwnerOperationsReport['orders']) {
  return analyticsOrderStates.map(state => ({
    ...state, count: orders[state.key], fraction: orders.batches > 0 ? orders[state.key] / orders.batches : null,
  }));
}

export function sortNamesAndValues<T extends {name:string}>(rows: readonly T[], sort: 'volume' | 'name', count: (row:T)=>number) {
  return [...rows].sort((a,b) => sort==='volume' ? count(b)-count(a) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name));
}

export function sortGuestService(rows: readonly ServiceKindMetric[], sort: 'volume' | 'response') {
  const byVolume = (a: ServiceKindMetric, b: ServiceKindMetric) =>
    b.requests-a.requests || analyticsServiceNames[a.kind].localeCompare(analyticsServiceNames[b.kind]);
  return [...rows].sort((a,b) => {
    if(sort==='volume')return byVolume(a,b);
    const left=a.average_acceptance_minutes, right=b.average_acceptance_minutes;
    // No recorded samples are distinct from a measured zero-minute response.
    if(left===null&&right!==null)return 1;
    if(right===null&&left!==null)return -1;
    return (right??0)-(left??0)||byVolume(a,b);
  });
}
