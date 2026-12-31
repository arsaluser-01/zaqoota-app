import React, { useId, useRef, useState } from 'react';
import { Activity, Clock3, Gift, MessageSquareText, PackageCheck, RefreshCw, Utensils } from 'lucide-react';
import type { OwnerOperationsReport } from '../../lib/ownerOperationsAnalytics';
import { useOwnerOperationsReport } from '../../lib/useOwnerOperationsReport';
import { analyticsServiceNames, orderShares, sortGuestService, sortNamesAndValues } from '../../lib/ownerAnalyticsPresentation';

const card = 'bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-2xl p-4 sm:p-5 min-w-0';
const muted = 'text-[#636D64] dark:text-[#9BA69C]';
const label = analyticsServiceNames;
const n = (value: number) => value.toLocaleString('en-GB');
const percent = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 1 });
const nativeSort = 'min-h-11 w-full rounded-lg border border-[#D7D0C2] bg-white px-2.5 text-sm text-[#1C2520] focus-visible:outline-2 focus-visible:outline-[#735524] dark:border-[#435145] dark:bg-[#242D26] dark:text-[#F5F2EB] dark:focus-visible:outline-[#EBCB81] sm:w-auto';

function Insight({ report }: { report: OwnerOperationsReport }) {
  const slower = report.service.by_kind.filter(row => row.response_sample_count >= 3 && report.service.response_sample_count > row.response_sample_count && row.average_acceptance_minutes !== null && report.service.average_acceptance_minutes !== null && row.average_acceptance_minutes > report.service.average_acceptance_minutes);
  const insights: { title: string; detail: string }[] = [];
  if (report.orders.submitted) insights.push({ title: `${n(report.orders.submitted)} order ${report.orders.submitted === 1 ? 'batch is' : 'batches are'} waiting for restaurant action`, detail: 'Among batches created in this report period. Check Staff → Orders for the current queue and later changes.' });
  if (report.service.awaiting_acceptance) insights.push({ title: `${n(report.service.awaiting_acceptance)} guest ${report.service.awaiting_acceptance === 1 ? 'request is' : 'requests are'} still awaiting acceptance`, detail: 'Among requests created in this report period. Check the live floor queue for coverage.' });
  if (slower.length) insights.push({ title: `${slower.map(row => label[row.kind]).join(', ')} requests are slower to be accepted`, detail: 'The recorded response sample was slower than the overall mean. Review coverage before drawing conclusions.' });
  if (report.feedback.low_ratings) insights.push({ title: `${n(report.feedback.low_ratings)} recent rating${report.feedback.low_ratings === 1 ? ' was' : 's were'} 1 or 2 stars`, detail: 'Read the private feedback comments and mark the follow-up reviewed.' });
  if (!insights.length) insights.push({ title: 'No monitored issue surfaced in these records', detail: 'Use order demand, request response times and private feedback together when deciding what to adjust.' });
  return <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{insights.slice(0, 4).map(item => <article key={item.title} className="rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#F8F6F1] dark:bg-[#202820] p-3"><p className="text-sm font-bold leading-snug">{item.title}</p><p className={`mt-1.5 text-xs leading-relaxed ${muted}`}>{item.detail}</p><span className={`mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide ${muted}`}><Activity className="h-3 w-3" />Rule-based · actual records</span></article>)}</div>;
}

const sections = ['orders', 'service', 'feedback', 'loyalty'] as const;
export type OperationsSection = typeof sections[number];

function Summary({ report, selected, onSelect, detailId }: { report: OwnerOperationsReport; selected: OperationsSection; onSelect: (value: OperationsSection) => void; detailId: string }) {
  const stats = [
    { label: 'Order batches', value: n(report.orders.batches), note: `${report.orders.submitted} submitted · ${report.orders.confirmed} confirmed · ${report.orders.served} served · ${report.orders.cancelled} cancelled · current states`, icon: PackageCheck },
    { label: 'Guest service requests', value: n(report.service.total), note: `${report.service.awaiting_acceptance} awaiting · ${report.service.accepted} accepted · ${report.service.completed} completed`, icon: Clock3 },
    { label: 'Private feedback', value: report.feedback.average_rating === null ? '—' : `${report.feedback.average_rating.toFixed(2)} / 5`, note: report.feedback.responses ? `${n(report.feedback.responses)} responses · ${n(report.feedback.low_ratings)} rated 1–2 stars` : 'No feedback recorded in this period', icon: MessageSquareText },
    { label: 'Loyalty activity', value: n(report.loyalty.awards + report.loyalty.redemptions), note: `${n(report.loyalty.points_awarded)} points awarded · ${n(report.loyalty.points_redeemed)} redeemed`, icon: Gift },
  ];
  return <div role="group" aria-label="Restaurant operations metrics" className="grid grid-cols-2 xl:grid-cols-4 gap-3">{stats.map(({ label: title, value, note, icon: Icon }, index) => {
    const key = sections[index], active = key === selected;
    return <button type="button" key={key} aria-pressed={active} aria-controls={detailId} onClick={() => onSelect(key)} className={`${card} text-left min-h-24 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] ${active ? 'ring-2 ring-inset ring-[#65794D] dark:ring-[#C5A059]' : ''}`}>
      <span className={`flex justify-between gap-2 text-xs ${muted}`}><span>{title}</span><Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[#9E7B35] dark:text-[#C5A059]" /></span>
      <span className="block mt-1 text-xl sm:text-2xl font-extrabold font-heading tabular-nums break-words">{value}</span>
      <span className={`block mt-1 text-xs leading-relaxed ${muted}`}>{note}</span>
    </button>;
  })}</div>;
}

function Detail({ report, selected, id }: { report: OwnerOperationsReport; selected: OperationsSection; id: string }) {
  const [dishSort,setDishSort]=useState<'volume'|'name'>('volume');
  const [serviceSort,setServiceSort]=useState<'volume'|'response'>('volume');
  const demandId=useId(),serviceId=useId();
  const format = (value: string) => <span className="font-bold tabular-nums">{value}</span>;
  if (selected === 'feedback') return <section id={id} className={card} aria-label="Private feedback breakdown">
    <h4 className="font-bold text-sm">Private feedback breakdown</h4>
    <p className={`text-xs mt-1 ${muted}`}>Submitted rating responses in this period. This does not represent all diners.</p>
    {report.feedback.responses ? <dl className="mt-3 grid gap-2 sm:grid-cols-3 text-sm">
      <div><dt className={muted}>Rating responses</dt><dd>{format(n(report.feedback.responses))}</dd></div>
      <div><dt className={muted}>Average rating</dt><dd>{format(report.feedback.average_rating === null ? 'Not recorded' : report.feedback.average_rating.toFixed(2) + ' / 5')}</dd></div>
      <div><dt className={muted}>Rated 1–2 stars</dt><dd>{format(`${n(report.feedback.low_ratings)} of ${n(report.feedback.responses)} responses`)}</dd></div>
    </dl> : <p className={`text-sm mt-4 ${muted}`}>No feedback responses recorded in this period.</p>}
  </section>;

  if (selected === 'loyalty') return <section id={id} className={card} aria-label="Loyalty breakdown">
    <h4 className="font-bold text-sm">Loyalty breakdown</h4>
    <p className={`text-xs mt-1 ${muted}`}>Recorded award and redemption events, not unique guests, purchase totals, or cash value. Historical award records do not all represent verified paid visits.</p>
    <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 text-sm">
      <div><dt className={muted}>Award events</dt><dd>{format(n(report.loyalty.awards))}</dd></div>
      <div><dt className={muted}>Redemption events</dt><dd>{format(n(report.loyalty.redemptions))}</dd></div>
      <div><dt className={muted}>Points awarded</dt><dd>{format(n(report.loyalty.points_awarded))}</dd></div>
      <div><dt className={muted}>Points redeemed</dt><dd>{format(n(report.loyalty.points_redeemed))}</dd></div>
    </dl>
  </section>;

  if (selected === 'orders') return <div id={id} className="grid grid-cols-1 xl:grid-cols-2 gap-3">
    <section className={card} aria-label="Order batch status">
      <h4 className="font-bold text-sm">Order batch status</h4>
      <p className={`text-xs mt-1 ${muted}`}>Current status of the {n(report.orders.batches)} in-app batches created in this period. Not table totals, settled sales or collected payment.</p>
      {report.orders.batches ? <div className="grow-x mt-4 flex h-3 overflow-hidden rounded-full bg-[#E9E7DF] dark:bg-[#2F3B32]" aria-hidden="true">
        {orderShares(report.orders).map(state => <span key={state.key} className={state.color} style={{width: (state.fraction ?? 0)*100 + '%'}} />)}
      </div> : <p className={'mt-4 text-sm '+muted}>No order batches recorded in this period.</p>}
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        {orderShares(report.orders).map(state => <div key={state.key} className="rounded-lg border border-[#E6E2D8] p-2.5 dark:border-[#2F3B32]">
          <dt className={'flex items-center gap-2 '+muted}><span aria-hidden="true" className={'size-2 shrink-0 rounded-full '+state.color}/>{state.label}</dt>
          <dd className="mt-1">{format(n(state.count))}{state.fraction!==null&&<span className={'ml-1 text-xs '+muted}>· {percent.format(state.fraction)}</span>}</dd>
        </div>)}
      </dl>
    </section>
    <section className={card} aria-labelledby={demandId}><div className="flex items-start gap-2"><Utensils className="h-4 w-4 mt-0.5 text-[#9E7B35] dark:text-[#C5A059]" /><div><h4 id={demandId} className="font-bold text-sm">Most ordered dishes</h4><p className={`text-xs mt-1 ${muted}`}>Up to 5 dishes by quantity from non-cancelled in-app batches. Full menu mix and revenue are not available.</p></div></div>
      {report.best_ordered_items.length ? <>
        <label className={'mt-3 flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between '+muted}>Sort ordered dishes
          <select className={nativeSort} value={dishSort} onChange={event=>setDishSort(event.target.value==='name'?'name':'volume')}>
            <option value="volume">Quantity (high to low)</option><option value="name">Dish name (A to Z)</option>
          </select>
        </label>
        <table className="mt-3 w-full table-fixed text-left text-sm">
          <caption className="sr-only">Most ordered dishes and exact quantities</caption>
          <thead className={'border-b border-[#E6E2D8] text-xs dark:border-[#2F3B32] '+muted}><tr>
            <th scope="col" aria-sort={dishSort==='name'?'ascending':undefined} className="py-2 font-semibold">Dish</th>
            <th scope="col" aria-sort={dishSort==='volume'?'descending':undefined} className="w-20 py-2 text-right font-semibold">Units</th>
          </tr></thead>
          <tbody className="divide-y divide-[#E6E2D8] dark:divide-[#2F3B32]">
            {sortNamesAndValues(report.best_ordered_items,dishSort,item=>item.quantity).map(item => <tr key={item.name}>
              <th scope="row" className="py-3 pr-2 text-left font-semibold [overflow-wrap:anywhere]">{item.name}</th>
              <td className="py-3 text-right font-bold tabular-nums">{n(item.quantity)}</td>
            </tr>)}
          </tbody>
        </table>
      </> : <p className={'mt-4 py-5 text-center text-sm '+muted}>No non-cancelled orders in this period.</p>}
    </section>
  </div>;

  return <section id={id} className={card} aria-labelledby={serviceId}>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h4 id={serviceId} className="font-bold text-base">Service response</h4>
        <p className={'mt-1 text-xs '+muted}>Time from guest request to staff acceptance, not completion time.</p></div>
      {report.service.by_kind.length>1&&<label className={'grid w-full gap-1 text-xs sm:w-auto '+muted}>Sort request types
        <select className={nativeSort} value={serviceSort} onChange={event=>setServiceSort(event.target.value==='response'?'response':'volume')}>
          <option value="volume">Request volume</option><option value="response">Longest average acceptance</option>
        </select>
      </label>}
    </header>
    <dl className="my-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F6F7F1] p-3 dark:bg-[#242D26] sm:grid-cols-4">
      <div><dt className={'text-xs '+muted}>Total requests</dt><dd className="text-xl font-bold tabular-nums">{n(report.service.total)}</dd></div>
      <div><dt className={'text-xs '+muted}>Awaiting acceptance</dt><dd className="text-xl font-bold tabular-nums">{n(report.service.awaiting_acceptance)}</dd></div>
      <div><dt className={'text-xs '+muted}>Average acceptance</dt><dd className="text-xl font-bold tabular-nums">{report.service.average_acceptance_minutes===null?'—':report.service.average_acceptance_minutes.toFixed(1)+' min'}</dd></div>
      <div><dt className={'text-xs '+muted}>Accepted samples</dt><dd className="text-xl font-bold tabular-nums">{n(report.service.response_sample_count)}</dd></div>
    </dl>
    <p className={'text-xs '+muted}>Unanswered requests are excluded from response time. A missing sample is not a zero-minute response. Counts are for the selected UTC period, not the live floor.</p>
    {report.service.by_kind.length ? <ol aria-label="Service comparison by request type" className="mt-3 divide-y divide-[#E6E2D8] dark:divide-[#2F3B32]">
      {sortGuestService(report.service.by_kind,serviceSort).map(row=><li key={row.kind} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 py-3.5">
        <div className="min-w-0">
          <p className="text-sm font-bold">{label[row.kind]} <span className={'ml-1 font-normal '+muted}>· {n(row.requests)} {row.requests===1?'request':'requests'}</span></p>
          <div aria-hidden="true" className="my-1.5 h-1.5 max-w-64 overflow-hidden rounded-full bg-[#E6E2D8] dark:bg-[#324136]">
            <span className="grow-x block h-full rounded-full bg-[#4A6651] dark:bg-[#8BB697]" style={{width:report.service.total?row.requests/report.service.total*100+'%':'0%'}}/>
          </div>
          <p className={'text-xs '+muted}>{n(row.awaiting_acceptance)} awaiting · {n(row.accepted)} accepted · {n(row.completed)} completed</p>
        </div>
        <p className="text-right text-sm font-bold tabular-nums">{row.average_acceptance_minutes===null?'No samples':row.average_acceptance_minutes.toFixed(1)+' min'}
          <span className={'block text-xs font-normal '+muted}>{n(row.response_sample_count)} accepted samples</span>
        </p>
      </li>)}
    </ol> : <p className={'mt-4 py-5 text-center text-sm '+muted}>No guest service requests in this period.</p>}
  </section>;
}

export function OwnerOperationsAnalyticsPanel({ report, days, selection, embedded = false }: {
  report: OwnerOperationsReport; days: 7 | 30; selection?: { value: OperationsSection; onChange: (section: OperationsSection) => void }; embedded?: boolean
}) {
  const [localSection, setLocalSection] = useState<OperationsSection>('orders');
  const selected = selection?.value ?? localSection;
  const setSelected = selection?.onChange ?? setLocalSection;
  const detailId = useId();
  if (embedded) return <Detail report={report} selected={selected} id={detailId} />;
  return <section className="space-y-3" aria-labelledby="operations-analytics-title">
    <div><h3 id="operations-analytics-title" className="text-lg font-extrabold font-heading">Restaurant operations</h3><p className={`mt-1 text-xs ${muted}`}>A practical view of order demand, service load, feedback and loyalty · last {days} UTC days</p></div>
    <div className="flex items-start gap-2 rounded-xl bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] p-3"><Activity className="w-4 h-4 mt-0.5 shrink-0 text-[#9E7B35] dark:text-[#C5A059]"/><p className={`text-xs leading-relaxed ${muted}`}>Numbers come from recorded Daavaro orders, service requests, feedback and loyalty activity. Order totals are not POS bills or settled revenue. Insights use transparent rules, not AI predictions.</p></div><Summary report={report} selected={selected} onSelect={setSelected} detailId={detailId}/>
    {selected !== 'service' && <p className={`text-xs ${muted}`}>{report.service.total === 0
      ? 'No guest service requests in this period.'
      : `Response-time sample: ${n(report.service.response_sample_count)} accepted responses. Unanswered requests are excluded.`}</p>}
    <Detail report={report} selected={selected} id={detailId}/><Insight report={report}/>
  </section>;
}

export function OwnerOperationsAnalytics({ restaurantId, days }: { restaurantId: string; days: 7 | 30 }) {
  const reportRegion = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<OperationsSection>('orders');
  return <div ref={reportRegion} role="region" aria-label="Restaurant operations report" tabIndex={-1} className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9E7B35]">
    <OperationsReportRequest
      key={JSON.stringify([restaurantId, days])}
      restaurantId={restaurantId} days={days} selected={section} onSelect={setSection}
      onFocusedRetry={() => reportRegion.current?.focus({ preventScroll: true })}
    />
  </div>;
}

function OperationsReportRequest({ restaurantId, days, selected, onSelect, onFocusedRetry }: {
  restaurantId: string; days: 7 | 30; selected: OperationsSection;
  onSelect: (section: OperationsSection) => void; onFocusedRetry: () => void;
}) {
  const [revision, setRevision] = useState(0);
  const state=useOwnerOperationsReport(restaurantId,days,revision);
  return state.loading ? <section className="space-y-3" aria-labelledby="operations-analytics-title"><div><h3 id="operations-analytics-title" className="text-lg font-extrabold font-heading">Restaurant operations</h3><p className={`mt-1 text-xs ${muted}`}>A practical view of order demand, service load, feedback and loyalty · last {days} UTC days</p></div><div role="status" className={`${card} text-sm ${muted}`}>Loading operational activity…</div></section>
    : state.error ? <section className="space-y-3" aria-labelledby="operations-analytics-title"><div><h3 id="operations-analytics-title" className="text-lg font-extrabold font-heading">Restaurant operations</h3><p className={`mt-1 text-xs ${muted}`}>A practical view of order demand, service load, feedback and loyalty · last {days} UTC days</p></div><div role="alert" className={`${card} flex flex-wrap items-center justify-between gap-3`}><div><p className="font-bold text-sm">Operational activity could not be verified</p><p className={`mt-1 text-xs ${muted}`}>Missing data is not shown as zero.</p></div><button type="button" onClick={event => {
        if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) {
          onFocusedRetry();
        }
        setRevision(value => value + 1);
      }} className="min-h-11 rounded-xl border border-[#D7D0C2] dark:border-[#3A483D] px-4 text-sm font-bold inline-flex items-center gap-2"><RefreshCw className="h-4 w-4" />Try again</button></div></section>
      : state.report ? <OwnerOperationsAnalyticsPanel report={state.report} days={days} selection={{ value: selected, onChange: onSelect }} /> : null;
}
