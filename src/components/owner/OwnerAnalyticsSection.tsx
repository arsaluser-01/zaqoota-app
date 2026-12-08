import React, { useEffect, useId, useRef, useState } from 'react';
import { BarChart3, Box, Eye, Info, RefreshCw, TriangleAlert, UtensilsCrossed } from 'lucide-react';
import { AnalyticsDays, AnalyticsError, AnalyticsMetric, OwnerAnalytics, analyticsMetrics } from '../../lib/ownerAnalytics';
import { useOwnerAnalytics } from '../../lib/useOwnerAnalytics';
import { OwnerOperationsAnalytics } from './OwnerOperationsAnalytics';

const card = 'bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-2xl sm:rounded-3xl shadow-xs';
const muted = 'text-[#636D64] dark:text-[#9BA69C]';
const button = 'min-h-11 px-3 rounded-xl text-xs font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059]';
const activeButton = 'bg-[#283618] text-[#FAF8F5] dark:bg-[#C5A059] dark:text-[#131714]';
const metricInfo = {
  menu_open: { label: 'Menu opens', detail: 'Repeat opens count', icon: Eye },
  item_view: { label: 'Dish views', detail: 'Detail-page opens', icon: UtensilsCrossed },
  ar_start: { label: 'AR session starts', detail: 'Recorded start events', icon: Box },
  ar_failed: { label: 'AR failures', detail: 'Recorded errors only', icon: TriangleAlert },
};
const fullCount = (value: number) => value.toLocaleString('en-GB');
const viewShare = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 1 });
const displayCount = (value: number) => value >= 1_000_000 ? new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(value) : fullCount(value);
export function analyticsDate(date: string, year = true) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' as const } : {}), timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
}

function ActivityChart({ report, metric }: { report: OwnerAnalytics; metric: AnalyticsMetric }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const titleId = useId();
  const descId = useId();
  useEffect(() => {
    const update = () => { if (ref.current) setWidth(Math.max(260, Math.round(ref.current.clientWidth))); };
    update();
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', update); return () => window.removeEventListener('resize', update); }
    const observer = new ResizeObserver(update); observer.observe(ref.current!); return () => observer.disconnect();
  }, []);
  const height = 220, left = 44, right = 8, top = 15, bottom = 35;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const maximum = Math.max(4, Math.ceil(Math.max(...report.daily.map(day => day[metric])) / 4) * 4);
  const step = plotWidth / report.daily.length;
  const barWidth = step * (report.days === 7 ? 0.48 : 0.62);
  const tickIndices = [0, Math.floor((report.daily.length - 1) / 2), report.daily.length - 1];
  return <div ref={ref} className="min-w-0">
    <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={`${titleId} ${descId}`} className="block overflow-visible">
      <title id={titleId}>{`${metricInfo[metric].label} by UTC day`}</title>
      <desc id={descId}>{`${fullCount(report.totals[metric])} recorded events from ${analyticsDate(report.start_date)} to ${analyticsDate(report.end_date)}. Exact daily values are available below.`}</desc>
      {[0, 0.5, 1].map(fraction => {
        const y = top + plotHeight * (1 - fraction);
        return <g key={fraction}>
          <line x1={left} x2={width - right} y1={y} y2={y} className="stroke-[#E6E2D8] dark:stroke-[#2F3B32]" />
          <text x={left - 8} y={y + 4} textAnchor="end" className="fill-[#636D64] dark:fill-[#9BA69C] text-xs">{new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(maximum * fraction)}</text>
        </g>;
      })}
      {report.daily.map((day, index) => <rect key={day.date} x={left + index * step + (step - barWidth) / 2} y={top + plotHeight * (1 - day[metric] / maximum)} width={barWidth} height={plotHeight * day[metric] / maximum} rx={3} className="fill-[#475B2E] dark:fill-[#C5A059] hover:fill-[#9E7B35] dark:hover:fill-[#EADCB9]">
        <title>{`${analyticsDate(day.date)}: ${fullCount(day[metric])} ${metricInfo[metric].label.toLowerCase()}`}</title>
      </rect>)}
      {tickIndices.map((index, position) => <text key={index} x={left + (index + 0.5) * step} y={height - 10} textAnchor={position === 0 ? 'start' : position === 2 ? 'end' : 'middle'} className="fill-[#636D64] dark:fill-[#9BA69C] text-xs">{analyticsDate(report.daily[index].date, false)}</text>)}
    </svg>
    <p className={`text-xs mt-2 ${muted}`}>Recorded events · UTC · Includes today</p>
    <details className={`text-xs mt-3 ${muted}`}>
      <summary className="cursor-pointer min-h-9 content-center focus-visible:outline-2 focus-visible:outline-[#C5A059]">View daily values</summary>
      <div className="max-h-60 overflow-auto mt-2">
        <table className="w-full text-left"><caption className="sr-only">Daily {metricInfo[metric].label.toLowerCase()} in UTC</caption>
          <thead><tr className="border-b border-[#E6E2D8] dark:border-[#2F3B32]"><th scope="col" className="py-2">Date</th><th scope="col" className="py-2 text-right">Events</th></tr></thead>
          <tbody>{report.daily.map(day => <tr key={day.date} className="border-b border-[#E6E2D8] dark:border-[#2F3B32]"><th scope="row" className="py-2 font-normal">{analyticsDate(day.date)}</th><td className="py-2 text-right tabular-nums">{fullCount(day[metric])}</td></tr>)}</tbody>
        </table>
      </div>
    </details>
  </div>;
}

export interface AnalyticsPanelProps {
  days: AnalyticsDays;
  onDaysChange: (days: AnalyticsDays) => void;
  onRetry: () => void;
  loading: boolean;
  report: OwnerAnalytics | null;
  error: AnalyticsError | null;
}
export function AnalyticsPanel({ days, onDaysChange, onRetry, loading, report, error }: AnalyticsPanelProps) {
  const [metric, setMetric] = useState<AnalyticsMetric>('menu_open');
  const wideRangeButton = useRef<HTMLButtonElement>(null);
  const focusRangeAfterShortcut = useRef(false);
  useEffect(() => {
    if (days !== 30 || !focusRangeAfterShortcut.current) return;
    focusRangeAfterShortcut.current = false;
    const target = wideRangeButton.current;
    // The shortcut unmounts on range change. Do not interrupt focus moved elsewhere.
    if (target && target.ownerDocument.activeElement === target.ownerDocument.body) target.focus();
  }, [days]);
  const trendId = useId();
  const titleId = useId();
  const available = !loading && !error ? report : null;
  const empty = available && analyticsMetrics.every(key => available.totals[key] === 0);
  return <section className="space-y-4 sm:space-y-5 text-[#1C2520] dark:text-[#F5F2EB]" aria-labelledby={titleId}>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h2 id={titleId} className="text-2xl font-extrabold font-heading">Analytics</h2>
        <p className={`text-xs mt-1 ${muted}`}>{available ? `${analyticsDate(available.start_date)} – ${analyticsDate(available.end_date)} · UTC` : `Last ${days} UTC calendar days · Includes today`}</p>
      </div>
      <div role="group" aria-label="Analytics date range" className={`${card} flex gap-1 p-1 rounded-2xl`}>
        {([7, 30] as const).map(value => <button key={value} ref={value === 30 ? wideRangeButton : undefined} type="button" aria-pressed={days === value} onClick={() => onDaysChange(value)} className={`${button} ${days === value ? activeButton : muted}`}>Last {value} days</button>)}
      </div>
    </div>
    <div className="flex items-start gap-2 p-3 rounded-xl bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32]">
      <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#9E7B35] dark:text-[#C5A059]" /><p className={`text-xs leading-relaxed ${muted}`}>Recorded activity, not unique customers, placements or sales. Tracking gaps and recording limits can omit activity.</p>
    </div>
    {loading ? <div aria-busy="true" role="status" aria-live="polite">
      <span className="sr-only">Loading analytics for the selected restaurant and period</span>
      <div aria-hidden="true" className="grid grid-cols-2 xl:grid-cols-4 gap-3">{analyticsMetrics.map(key => <div key={key} className={`${card} p-4 h-32`}><div className="h-3 w-3/4 rounded bg-[#F3EFEA] dark:bg-[#242D26]" /><div className="h-7 w-1/3 mt-5 rounded bg-[#F3EFEA] dark:bg-[#242D26]" /></div>)}</div>
      <div className={`${card} mt-4 p-10 text-center min-h-64 flex flex-col items-center justify-center gap-3`}><RefreshCw className="w-6 h-6 text-[#C5A059] motion-safe:animate-spin" /><p className={`text-sm ${muted}`}>Loading activity…</p></div>
    </div> : error ? <div role="alert" className={`${card} p-7 sm:p-10 text-center min-h-64 flex flex-col items-center justify-center gap-3`}>
      <TriangleAlert className="w-7 h-7 text-rose-600 dark:text-rose-300" /><h3 className="text-lg font-bold font-heading">{error.kind === 'unavailable' ? 'Analytics is not available yet' : 'Activity could not be loaded'}</h3>
      <p className={`max-w-md text-sm ${muted}`}>{error.message}</p><p className={`text-xs ${muted}`}>Your menu remains available. Missing data is not shown as zero.</p>
      <button type="button" onClick={onRetry} className={`${button} ${activeButton} inline-flex items-center gap-2 mt-2`}><RefreshCw className="w-4 h-4" />Try again</button>
    </div> : available ? <>
      <div role="group" aria-label="Menu activity metrics" className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {analyticsMetrics.map(key => { const Icon = metricInfo[key].icon; const selected = key === metric; return <button type="button" key={key} aria-pressed={selected}
          aria-controls={trendId} onClick={() => setMetric(key)} className={`${card} min-h-24 min-w-0 p-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] ${selected ? 'ring-2 ring-inset ring-[#65794D] dark:ring-[#C5A059]' : ''}`}>
          <span className={`flex items-start justify-between gap-2 text-xs ${muted}`}><span>{metricInfo[key].label}</span><Icon aria-hidden="true" className="w-4 h-4 shrink-0 text-[#9E7B35] dark:text-[#C5A059]" /></span>
          <span title={fullCount(available.totals[key])} className="block text-2xl sm:text-3xl font-extrabold font-heading my-1 tabular-nums break-words"><span aria-hidden="true">{displayCount(available.totals[key])}</span><span className="sr-only">{fullCount(available.totals[key])}</span></span>
          <span className={`block text-xs ${muted}`}>{metricInfo[key].detail}</span>
        </button>; })}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[1.3fr_1fr] gap-4 items-start">
        <section id={trendId} className={`${card} p-4 sm:p-5 min-w-0`} aria-label={metricInfo[metric].label + ' daily trend'}>
          <div className="mb-4"><h3 className="text-base font-bold font-heading">{metricInfo[metric].label} by day</h3><p className={`text-xs mt-1 ${muted}`}>Daily recorded totals · UTC</p></div>
          {empty ? <div role="status" className="min-h-48 flex flex-col items-center justify-center text-center gap-3"><BarChart3 className="w-7 h-7 text-[#C5A059]" /><h4 className="font-bold text-sm">No recorded activity in this period</h4><p className={`text-xs max-w-sm ${muted}`}>This does not prove that nobody visited your menu.</p>{days === 7 && <button type="button" onClick={event => {
            focusRangeAfterShortcut.current = event.currentTarget.ownerDocument.activeElement === event.currentTarget;
            onDaysChange(30);
          }} className={`${button} ${activeButton}`}>Try last 30 days</button>}</div> : <ActivityChart report={available} metric={metric} />}
        </section>
        <section className={`${card} p-4 sm:p-5 min-w-0`}>
          <h3 className="text-base font-bold font-heading">Most-viewed dishes</h3>
          <p className={`text-xs mt-1 mb-2 ${muted}`}>Up to 10 dishes · detail opens, not orders · last {days} days</p>
          {available.popular_dishes.length ? <>
            <p className={`text-xs ${muted}`}>Share is out of all {fullCount(available.totals.item_view)} recorded dish views, including unlisted and unattributed views.</p>
            <ol className="mt-2">{available.popular_dishes.map((dish, index) => {
              const share = dish.views / available.totals.item_view;
              return <li key={dish.item_id ?? 'unattributed'} className="grid grid-cols-[20px_minmax(0,1fr)_auto] gap-2 items-center py-3 border-b last:border-0 border-[#E6E2D8] dark:border-[#2F3B32]">
                <span aria-hidden="true" className={`text-xs tabular-nums ${muted}`}>{String(index + 1).padStart(2, '0')}</span>
                <span className="font-bold text-sm break-words [overflow-wrap:anywhere]">{dish.name}
                  <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#ECE8DD] dark:bg-[#2F3B32]"><span className="block h-full rounded-full bg-[#65794D] dark:bg-[#C5A059]" style={{width: share * 100 + '%'}} /></span>
                </span>
                <span className="font-bold text-sm text-right tabular-nums">{fullCount(dish.views)}<span className={`block text-xs font-normal ${muted}`}>{share < .001 ? '<0.1%' : viewShare.format(share)} of views</span></span>
              </li>;
            })}</ol>
          </> : <p className={`text-sm py-8 text-center ${muted}`}>{available.totals.item_view > 0 ? 'Dish views were recorded, but no matching dishes were available to rank.' : 'No dish views recorded in this period.'}</p>}
          {available.unattributed_dish_views > 0 && <p className={`text-xs mt-3 ${muted}`}>{fullCount(available.unattributed_dish_views)} dish views have no matching dish.</p>}
          {available.totals.item_view > 0 && <p className={`text-xs mt-2 ${muted}`}>Historical views may include archived dishes.</p>}
        </section>
      </div>
      <details className={`${card} px-4 sm:px-5 py-3 text-xs ${muted}`}><summary className="min-h-9 content-center cursor-pointer font-bold text-[#1C2520] dark:text-[#F5F2EB] focus-visible:outline-2 focus-visible:outline-[#C5A059]">How to read these numbers</summary>
        <div className="space-y-3 py-3 leading-relaxed"><p><strong>Menu opens</strong> include repeated openings and refreshes. They are not unique customers.</p><p><strong>AR session starts</strong> count reported start events, not every launch tap or successful table placement.</p><p><strong>AR failures</strong> count recorded errors and timeouts. A comparable total-attempt count is not recorded, so these numbers do not form a failure rate.</p><p><strong>Coverage</strong> can be incomplete because of connection errors, recording limits and historical tracking gaps. These reports count retained event detail; dish rankings may include archived or unavailable dishes.</p><p><strong>Time</strong> uses UTC calendar days, including the current partial day. Activity is not evidence of orders, revenue or sales.</p></div>
      </details>
      <p className={`flex items-start gap-2 text-xs leading-relaxed ${muted}`}><Info className="w-4 h-4 shrink-0 mt-0.5 text-[#C5A059]" /><span><strong>Not measured yet:</strong> inline 3D use and total AR launch attempts. Automatic model preparation is not evidence that someone viewed 3D.</span></p>
      <p className={`text-xs ${muted}`}>Report generated {new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(available.generated_at))} UTC.</p>
    </> : null}
  </section>;
}

export function OwnerAnalyticsSection({ restaurantId }: { restaurantId: string }) {
  const [days, setDays] = useState<AnalyticsDays>(7);
  const [revision, setRevision] = useState(0);
  const state = useOwnerAnalytics(restaurantId, days, revision);
  const result = state.status === 'settled' ? state.result : null;
  return <div className="space-y-7">
    <AnalyticsPanel days={days} onDaysChange={setDays} onRetry={() => setRevision(value => value + 1)} loading={state.status === 'loading'} report={result?.data ?? null} error={result?.error ?? null} />
    <OwnerOperationsAnalytics restaurantId={restaurantId} days={days} />
  </div>;
}
