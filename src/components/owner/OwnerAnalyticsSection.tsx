import React, { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { ArrowUpRight, BarChart3, Box, CalendarDays, Download, Eye, Info, MapPin, RefreshCw, TriangleAlert, UtensilsCrossed } from 'lucide-react';
import { AnalyticsDays, AnalyticsError, AnalyticsMetric, OwnerAnalytics, analyticsMetrics } from '../../lib/ownerAnalytics';
import { useOwnerAnalytics } from '../../lib/useOwnerAnalytics';
import { OwnerOperationsAnalyticsPanel, type OperationsSection } from './OwnerOperationsAnalytics';
import { useOwnerOperationsReport } from '../../lib/useOwnerOperationsReport';
import { activityPeak, sortNamesAndValues } from '../../lib/ownerAnalyticsPresentation';
import { makeOwnerReportCsv } from '../../lib/ownerReportCsv';
import { ReportOrdersMix, ReportVolumeTrend } from './OwnerReportOverview';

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
  const peak = activityPeak(report.daily, metric);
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
    <p className={'text-xs mt-2 '+muted}>Recorded events · UTC · Includes today</p>
    {peak&&<p className={'mt-1 text-xs '+muted}>Highest recorded day: <strong>{fullCount(peak.count)}</strong> on {analyticsDate(peak.dates[0],false)}{peak.dates.length>1?' (tied with '+(peak.dates.length-1)+' more '+(peak.dates.length===2?'day':'days')+')':''}.</p>}
    <details className={`text-xs mt-3 ${muted}`}>
      <summary className="cursor-pointer min-h-11 content-center focus-visible:outline-2 focus-visible:outline-[#C5A059]">View daily values</summary>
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
  embedded?: boolean;
  outerRangeButton?: RefObject<HTMLButtonElement | null>;
  initialMetric?: AnalyticsMetric;
}
export function AnalyticsPanel({ days, onDaysChange, onRetry, loading, report, error, embedded=false, outerRangeButton, initialMetric='menu_open' }: AnalyticsPanelProps) {
  const [metric, setMetric] = useState<AnalyticsMetric>(initialMetric);
  const [dishSort,setDishSort]=useState<'volume'|'name'>('volume');
  const wideRangeButton = useRef<HTMLButtonElement>(null);
  const focusRangeAfterShortcut = useRef(false);
  useEffect(() => {
    if (days !== 30 || !focusRangeAfterShortcut.current) return;
    focusRangeAfterShortcut.current = false;
    const target = outerRangeButton?.current ?? wideRangeButton.current;
    // The shortcut unmounts on range change. Do not interrupt focus moved elsewhere.
    if (target && target.ownerDocument.activeElement === target.ownerDocument.body) target.focus();
  }, [days, outerRangeButton]);
  const trendId = useId();
  const titleId = useId();
  const available = !loading && !error ? report : null;
  const empty = available && analyticsMetrics.every(key => available.totals[key] === 0);
  return <section className="space-y-4 sm:space-y-5 text-[#1C2520] dark:text-[#F5F2EB]" aria-labelledby={embedded?undefined:titleId}>
    {!embedded&&<div className="flex flex-wrap items-start justify-between gap-4">
      <div><h2 id={titleId} className="text-2xl font-extrabold font-heading">Analytics</h2>
        <p className={`text-xs mt-1 ${muted}`}>{available ? `${analyticsDate(available.start_date)} – ${analyticsDate(available.end_date)} · UTC` : `Last ${days} UTC calendar days · Includes today`}</p>
      </div>
      <div role="group" aria-label="Analytics date range" className={`${card} flex gap-1 p-1 rounded-2xl`}>
        {([7, 30] as const).map(value => <button key={value} ref={value === 30 ? wideRangeButton : undefined} type="button" aria-pressed={days === value} onClick={() => onDaysChange(value)} className={`${button} ${days === value ? activeButton : muted}`}>Last {value} days</button>)}
      </div>
    </div>}
    <div className="flex items-start gap-2 p-3 rounded-xl bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32]">
      <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#9E7B35] dark:text-[#C5A059]" /><p className={`text-xs leading-relaxed ${muted}`}>Recorded activity, not unique customers, placements or sales. Tracking gaps and recording limits can omit activity.</p>
    </div>
    {loading ? <div aria-busy="true" role="status" aria-live="polite">
      <span className="sr-only">Loading analytics for the selected restaurant and period</span>
      <div aria-hidden="true" className="grid grid-cols-2 @min-[36rem]:grid-cols-4 gap-3">{analyticsMetrics.map(key => <div key={key} className={`${card} p-4 h-32`}><div className="h-3 w-3/4 rounded bg-[#F3EFEA] dark:bg-[#242D26]" /><div className="h-7 w-1/3 mt-5 rounded bg-[#F3EFEA] dark:bg-[#242D26]" /></div>)}</div>
      <div className={`${card} mt-4 p-10 text-center min-h-64 flex flex-col items-center justify-center gap-3`}><RefreshCw className="w-6 h-6 text-[#C5A059] motion-safe:animate-spin" /><p className={`text-sm ${muted}`}>Loading activity…</p></div>
    </div> : error ? <div role="alert" className={`${card} p-7 sm:p-10 text-center min-h-64 flex flex-col items-center justify-center gap-3`}>
      <TriangleAlert className="w-7 h-7 text-rose-600 dark:text-rose-300" /><h3 className="text-lg font-bold font-heading">{error.kind === 'unavailable' ? 'Analytics is not available yet' : 'Activity could not be loaded'}</h3>
      <p className={`max-w-md text-sm ${muted}`}>{error.message}</p><p className={`text-xs ${muted}`}>Your menu remains available. Missing data is not shown as zero.</p>
      <button type="button" onClick={onRetry} className={`${button} ${activeButton} inline-flex items-center gap-2 mt-2`}><RefreshCw className="w-4 h-4" />Try again</button>
    </div> : available ? <>
      <div role="group" aria-label="Menu activity metrics" className="grid grid-cols-2 @min-[36rem]:grid-cols-4 gap-3">
        {analyticsMetrics.map(key => { const Icon = metricInfo[key].icon; const selected = key === metric; return <button type="button" key={key} aria-pressed={selected}
          aria-controls={trendId} onClick={() => setMetric(key)} className={`${card} min-h-24 min-w-0 p-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] ${selected ? 'ring-2 ring-inset ring-[#65794D] dark:ring-[#C5A059]' : ''}`}>
          <span className={`flex items-start justify-between gap-2 text-xs ${muted}`}><span>{metricInfo[key].label}</span><Icon aria-hidden="true" className="w-4 h-4 shrink-0 text-[#9E7B35] dark:text-[#C5A059]" /></span>
          <span title={fullCount(available.totals[key])} className="block text-2xl sm:text-3xl font-extrabold font-heading my-1 tabular-nums break-words"><span aria-hidden="true">{displayCount(available.totals[key])}</span><span className="sr-only">{fullCount(available.totals[key])}</span></span>
          <span className={`block text-xs ${muted}`}>{metricInfo[key].detail}</span>
        </button>; })}
      </div>
      <div className="grid grid-cols-1 @min-[50rem]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-4 items-start">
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
            <label className={'mt-3 flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between '+muted}>Sort viewed dishes
              <select value={dishSort} onChange={event=>setDishSort(event.target.value==='name'?'name':'volume')}
                className="min-h-11 rounded-lg border border-[#D7D0C2] bg-white px-2.5 text-sm text-[#1C2520] focus-visible:outline-2 focus-visible:outline-[#735524] dark:border-[#435145] dark:bg-[#242D26] dark:text-[#F5F2EB] dark:focus-visible:outline-[#EBCB81]">
                <option value="volume">Views (high to low)</option><option value="name">Dish name (A to Z)</option>
              </select>
            </label>
            <ol aria-label="Most-viewed dishes" className="mt-2">{sortNamesAndValues(available.popular_dishes,dishSort,dish=>dish.views).map((dish, index) => {
              const share = dish.views / available.totals.item_view;
              return <li key={dish.item_id ?? 'unattributed'} className="grid grid-cols-[20px_minmax(0,1fr)_auto] gap-2 items-center py-3 border-b last:border-0 border-[#E6E2D8] dark:border-[#2F3B32]">
                <span aria-hidden="true" className={`text-xs tabular-nums ${muted}`}>{String(index + 1).padStart(2, '0')}</span>
                <span className="font-bold text-sm break-words [overflow-wrap:anywhere]">{dish.name}
                  <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#ECE8DD] dark:bg-[#2F3B32]"><span className="grow-x block h-full rounded-full bg-[#65794D] dark:bg-[#C5A059]" style={{width: share * 100 + '%'}} /></span>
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

const reportSections=[
 {key:'overview',label:'Overview'},
 {key:'menu',label:'Menu performance'},
 {key:'orders',label:'Orders'},
 {key:'service',label:'Service'},
 {key:'feedback',label:'Feedback'},
 {key:'loyalty',label:'Loyalty'},
] as const;
type ReportSection=typeof reportSections[number]['key'];

const workplaceFocus='focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81]';

export function OwnerAnalyticsSection({ restaurantId, restaurantName = 'Selected restaurant' }: { restaurantId: string; restaurantName?: string }) {
  const [days,setDays]=useState<AnalyticsDays>(7);
  const [area,setArea]=useState<ReportSection>('overview');
  const [menuMetric,setMenuMetric]=useState<AnalyticsMetric>('menu_open');
  const [metricRevision,setMetricRevision]=useState(0);
  const [opsRevision,setOpsRevision]=useState(0);
  const activityState=useOwnerAnalytics(restaurantId,days,metricRevision);
  const operationsState=useOwnerOperationsReport(restaurantId,days,opsRevision);
  const activity=activityState.status==='settled'?activityState.result.data:null;
  const activityError=activityState.status==='settled'?activityState.result.error:null;
  const operations=operationsState.report;
  const title=useId(),sectionTitle=useId(),sectionId=useId();
  const range30=useRef<HTMLButtonElement>(null);
  const reportHeading=useRef<HTMLHeadingElement>(null);
  const navigateByCard=useRef(false);
  const [downloadStatus,setDownloadStatus]=useState('');
  useEffect(()=>{
    if(navigateByCard.current){navigateByCard.current=false;reportHeading.current?.focus();}
  },[area]);

  // Both report families are fetched independently; selecting a view doesn't refetch either.
  const matchingPeriods=!activity||!operations||(activity.start_date===operations.start_date&&activity.end_date===operations.end_date);
  const summaryPeriod=matchingPeriods?(activity??operations):null;
  const activePeriod=area==='overview'?summaryPeriod:area==='menu'?activity:operations;
  const selectedLabel=reportSections.find(section=>section.key===area)?.label;
  const allowExport=area==='overview'?!!activity&&!!operations&&matchingPeriods
    :area==='menu'?!!activity:!!operations;
  useEffect(()=>setDownloadStatus(''),[area,days,restaurantId]);
  const download=()=>{
    if(!allowExport)return;
    const csv=makeOwnerReportCsv(area,restaurantName,activity,operations);
    if(!csv)return;
    const address=URL.createObjectURL(new Blob([csv.contents],{type:'text/csv;charset=utf-8'}));
    const anchor=document.createElement('a');
    anchor.href=address;
    anchor.download=csv.filename;
    document.body.append(anchor);
    try { anchor.click(); setDownloadStatus('CSV download started.'); }
    finally { anchor.remove(); window.setTimeout(()=>URL.revokeObjectURL(address),1000); }
  };
  const openReport=(key:ReportSection, metric?:AnalyticsMetric)=>{
    if(metric)setMenuMetric(metric);
    navigateByCard.current=true;
    setArea(key);
  };
  const retryActivity=()=>{
    reportHeading.current?.focus({preventScroll:true});
    setMetricRevision(value=>value+1);
  };
  const retryOperations=()=>{
    reportHeading.current?.focus({preventScroll:true});
    setOpsRevision(value=>value+1);
  };
  const summaryRows: {area:ReportSection;label:string;value:string;detail:string;metric?:AnalyticsMetric}[]=[
    {area:'menu',label:'Menu opens',metric:'menu_open',value:activity?fullCount(activity.totals.menu_open):'—',detail:activity?'Includes repeat openings.':activityError?'Activity report unavailable.':'Loading menu activity…'},
    {area:'menu',label:'Dish views',metric:'item_view',value:activity?fullCount(activity.totals.item_view):'—',detail:activity?'Recorded detail opens, not orders.':activityError?'Activity report unavailable.':'Loading menu activity…'},
    {area:'orders',label:'Order batches',value:operations?fullCount(operations.orders.batches):'—',detail:operations?fullCount(operations.orders.served)+' marked served · not sales.':operationsState.error?'Operations report unavailable.':'Loading order activity…'},
    {area:'service',label:'Guest requests',value:operations?fullCount(operations.service.total):'—',detail:operations?fullCount(operations.service.awaiting_acceptance)+' awaiting among this period’s requests.':operationsState.error?'Operations report unavailable.':'Loading service activity…'},
    {area:'feedback',label:'Private feedback',value:operations?.feedback.average_rating!=null?operations.feedback.average_rating.toFixed(2)+' / 5':'—',detail:operations?fullCount(operations.feedback.responses)+' recorded responses.':operationsState.error?'Operations report unavailable.':'Loading feedback…'},
    {area:'loyalty',label:'Loyalty activity',value:operations?fullCount(operations.loyalty.awards+operations.loyalty.redemptions):'—',detail:operations?fullCount(operations.loyalty.awards)+' awards · '+fullCount(operations.loyalty.redemptions)+' redemptions.':operationsState.error?'Operations report unavailable.':'Loading loyalty activity…'},
  ];

  return <section aria-labelledby={title} className="@container min-w-0 space-y-4 text-[#1C2520] dark:text-[#F5F2EB] sm:space-y-5">
    <header className="overflow-hidden rounded-2xl border border-[#D9DED0] bg-[#EEF1E6] dark:border-[#3C5145] dark:bg-[#24352B]">
      <div className="flex flex-wrap items-start justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6 sm:py-5">
        <div className="min-w-0 flex-1 self-center">
          <p className="hidden text-xs font-bold uppercase tracking-wider text-[#52654F] dark:text-[#B4CEB7] sm:block">Owner workspace</p>
          <h2 id={title} className="font-heading text-xl font-extrabold sm:mt-1 sm:text-3xl">Reports &amp; analytics</h2>
          <p className="mt-1 hidden text-sm text-[#405644] dark:text-[#CFDBCD] sm:block">See what guests browse, order and ask for.</p>
        </div>
        <button type="button" disabled={!allowExport} onClick={download} aria-label={`Export ${selectedLabel} CSV`}
          className={'inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#ADBEAB] bg-white px-3 text-sm font-bold text-[#253B31] enabled:hover:bg-[#F6FAF2] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#677D6D] dark:bg-[#18251E] dark:text-[#F5F2EB] dark:enabled:hover:bg-[#304337] '+workplaceFocus}>
          <Download aria-hidden="true" className="size-4" /> Export CSV
        </button>
        <span role="status" className="sr-only">{downloadStatus}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#D9DED0] bg-white/80 px-3 py-2.5 dark:border-[#3C5145] dark:bg-[#1A231D] sm:px-5">
        <div className="min-w-0 space-y-1">
          <p className="flex min-w-0 items-center gap-2 text-sm font-bold"><MapPin aria-hidden="true" className="size-4 shrink-0 text-[#557055] dark:text-[#B4CEB7]"/><bdi className="[overflow-wrap:anywhere]">{restaurantName}</bdi></p>
          <p className={'flex items-center gap-2 text-xs '+muted}><CalendarDays aria-hidden="true" className="size-4 shrink-0"/><span>{activePeriod
            ? analyticsDate(activePeriod.start_date)+' – '+analyticsDate(activePeriod.end_date)
            : 'Last '+days+' calendar days'} · UTC · Includes today</span></p>
        </div>
        <div role="group" aria-label="Analytics date range" className="inline-flex max-w-full items-center gap-1 rounded-xl border border-[#E1DED3] bg-[#F6F5EE] p-1 dark:border-[#354337] dark:bg-[#202920]">
          {([7,30] as const).map(value=><button key={value} type="button" ref={value===30?range30:undefined}
            aria-pressed={days===value} onClick={()=>setDays(value)} className={button+' '+workplaceFocus+' '+(days===value?activeButton:muted)}>Last {value} days</button>)}
        </div>
      </div>
    </header>

    <label className="flex items-center gap-3 rounded-xl border border-[#E1DED3] bg-white px-3 py-1 text-sm font-bold dark:border-[#354337] dark:bg-[#1A201B] sm:hidden">
      Report
      <select aria-controls={sectionId} value={area}
        onChange={event=>{
          const choice=reportSections.find(section=>section.key===event.currentTarget.value);
          if(choice)setArea(choice.key);
        }}
        className={'min-h-11 min-w-0 flex-1 rounded-lg border border-[#D7D0C2] bg-[#F7F7F0] px-2 text-sm dark:border-[#435145] dark:bg-[#242D26] '+workplaceFocus}>
        {reportSections.map(section=><option key={section.key} value={section.key}>{section.label}</option>)}
      </select>
    </label>
    <div role="group" aria-label="Analytics reports" className="hidden gap-1 rounded-xl border border-[#E1DED3] bg-white p-1 dark:border-[#354337] dark:bg-[#1A201B] sm:grid sm:grid-cols-3 @min-[54rem]:grid-cols-6">
      {reportSections.map(section=><button key={section.key} type="button" aria-pressed={area===section.key} aria-controls={sectionId}
        onClick={()=>setArea(section.key)}
        className={'min-h-11 rounded-lg px-3 text-sm font-semibold '+workplaceFocus+' '+(area===section.key
          ?'bg-[#E9EFE4] text-[#283618] dark:bg-[#334136] dark:text-[#E8F0E6]'
          :'text-[#536158] hover:bg-[#F5F5EF] dark:text-[#BBC9BE] dark:hover:bg-[#273229]')}>{section.label}</button>)}
    </div>

    <section id={sectionId} aria-labelledby={sectionTitle} className="min-w-0 space-y-3">
      <h3 ref={reportHeading} id={sectionTitle} tabIndex={-1} className={'font-heading text-lg font-bold '+workplaceFocus}>
        {area==='overview'?'Period overview':selectedLabel}
      </h3>
      {area==='overview'?<>
        {!matchingPeriods&&<p role="status" className={card+' p-3 text-sm'}>The two reports returned different UTC dates. Check the exact dates in each report rather than comparing these totals.</p>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 @min-[64rem]:grid-cols-6">
          {summaryRows.map(row=><button key={row.label} type="button" onClick={()=>openReport(row.area,row.metric)}
            className={card+' min-h-24 min-w-0 p-3 text-left hover:border-[#9DB197] dark:hover:border-[#7F9B83] '+workplaceFocus}>
            <span className={'flex items-start justify-between gap-1 text-xs font-semibold '+muted}>{row.label}<ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" /></span>
            <span className="my-1 block font-heading text-2xl font-extrabold tabular-nums [overflow-wrap:anywhere]">{row.value}</span>
            <span className={'block text-xs leading-relaxed '+muted}>{row.detail}</span>
          </button>)}
        </div>
        {(activityError||operationsState.error)&&<div role="alert" className={card+' space-y-2 p-3 text-sm'}>
          <p>Part of this report could not be verified. Missing data is not shown as zero.</p>
          <div className="flex flex-wrap gap-2">
            {activityError&&<button type="button" className={button+' '+activeButton+' '+workplaceFocus} onClick={retryActivity}>Retry menu activity</button>}
            {operationsState.error&&<button type="button" className={button+' '+activeButton+' '+workplaceFocus} onClick={retryOperations}>Retry operations</button>}
          </div>
        </div>}
        {(activity||operations)&&<div className="grid min-w-0 gap-3 @min-[50rem]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          {activity&&<ReportVolumeTrend report={activity}/>}
          {operations&&<ReportOrdersMix report={operations} onOpen={()=>openReport('orders')}/>}
        </div>}
        {operations&&<section className={card+' p-4 sm:p-5'} aria-label="What to review">
          <h4 className="font-heading text-base font-bold">What to review</h4>
          <ul className="mt-2 space-y-2 text-sm">
            {operations.orders.submitted>0&&<li>{fullCount(operations.orders.submitted)} batches created in this period are still submitted. Check the live Orders queue for current action.</li>}
            {!!operations.service.awaiting_acceptance&&<li>{fullCount(operations.service.awaiting_acceptance)} requests in this period are still awaiting acceptance. Compare request types and sample sizes in Service.</li>}
            {!!operations.feedback.low_ratings&&<li>{fullCount(operations.feedback.low_ratings)} of {fullCount(operations.feedback.responses)} private ratings were 1–2 stars. Read the relevant feedback before changing service.</li>}
            {!operations.orders.submitted&&!operations.service.awaiting_acceptance&&!operations.feedback.low_ratings&&<li>No submitted batches, waiting requests or low ratings were recorded for the checks above.</li>}
          </ul>
        </section>}
        <details className={card+' px-3 py-1 sm:px-4'}>
          <summary className={'min-h-11 cursor-pointer content-center text-sm font-semibold '+workplaceFocus}>What these reports count</summary>
          <div className={'space-y-2 pb-3 text-sm '+muted}>
            <p>Menu events include repeat opens. Dish views, quantities ordered and loyalty events are separate totals; they do not establish conversion or unique diners.</p>
            <p>Order statuses apply to batches created in the selected period. Daavaro does not report POS revenue, profit or hour-of-day activity here. An order marked served is not proof of money collected.</p>
            <p>7 days and 30 days overlap and are not a growth comparison. The current UTC day may be incomplete. Acceptance time excludes unanswered requests. Historical loyalty records do not all represent verified paid visits.</p>
          </div>
        </details>
      </>:area==='menu'?
        <AnalyticsPanel embedded initialMetric={menuMetric} outerRangeButton={range30} days={days} onDaysChange={setDays} onRetry={retryActivity}
          loading={activityState.status==='loading'} report={activity} error={activityError} />
        :operationsState.loading?<p role="status" className={card+' p-4 text-sm '+muted}>Loading operational activity…</p>
        :operationsState.error?<div role="alert" className={card+' space-y-3 p-4'}>
          <p className="font-semibold">Operational activity could not be verified</p>
          <p className={'text-sm '+muted}>Missing data is not shown as zero.</p>
          <button type="button" className={button+' '+activeButton+' '+workplaceFocus} onClick={retryOperations}>Try again</button>
        </div>
        :operations?<OwnerOperationsAnalyticsPanel report={operations} days={days} embedded
          selection={{value:area,onChange:(value:OperationsSection)=>setArea(value)}} />:null}
    </section>
  </section>;
}
