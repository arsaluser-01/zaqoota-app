import React, { useId } from 'react';
import type { OwnerAnalytics } from '../../lib/ownerAnalytics';
import type { OwnerOperationsReport } from '../../lib/ownerOperationsAnalytics';

const card = 'min-w-0 rounded-2xl border border-[#E2E0D5] bg-white p-4 dark:border-[#39473C] dark:bg-[#1A201B] sm:p-5';
const muted = 'text-xs leading-relaxed text-[#4E5B50] dark:text-[#BDCBBC]';
const fmt = (n: number) => n.toLocaleString('en-GB');

export function ReportVolumeTrend({ report }: { report: OwnerAnalytics }) {
  const title = useId();
  const plot = useId();
  const max = Math.max(1, ...report.daily.flatMap(d => [d.menu_open,d.item_view]));
  const point = (index: number, value: number) => [32+index*320/(report.daily.length-1), 106-value*86/max];
  const series = [
    {label:'Menu opens', key:'menu_open', swatch:'bg-[#3E6C53] dark:bg-[#85B095]', color:'stroke-[#3E6C53] dark:stroke-[#85B095]'},
    {label:'Dish views', key:'item_view', swatch:'bg-[#AA6B28] dark:bg-[#E3B36D]', color:'stroke-[#AA6B28] dark:stroke-[#E3B36D]'},
  ] as const;
  const date = (s: string) => new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
  const active = report.totals.menu_open > 0 || report.totals.item_view > 0;
  return <section className={card} aria-labelledby={title}>
    <h4 id={title} className="text-base font-bold">Menu activity by day</h4>
    <p className={muted}>Detail opens and menu opens are events, not diners or sales.</p>
    {active ? <>
      <ul className="my-3 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
        {series.map(s=><li key={s.key} className="flex items-center gap-2"><span className={'size-2.5 rounded-full '+s.swatch} aria-hidden="true"/>{s.label}</li>)}
      </ul>
      <svg viewBox="0 0 368 134" width="100%" className="block max-h-64" role="img" aria-labelledby={plot}>
        <title id={plot}>Daily recorded menu opens and dish views. Exact values are in the table below.</title>
        {[0,max].map(v=>{const y=point(0,v)[1];return <g key={v}><line x1="32" x2="352" y1={y} y2={y} className="stroke-[#DDDCD1] dark:stroke-[#435146]" /><text x="26" y={y+3} textAnchor="end" fontSize="9" className="fill-[#4E5B50] dark:fill-[#BDCBBC]">{new Intl.NumberFormat('en-GB',{notation:'compact'}).format(v)}</text></g>;})}
        {series.map(s=><polyline key={s.key} points={report.daily.map((d,i)=>point(i,d[s.key]).join(',')).join(' ')} fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" className={s.color} />)}
        <text x="32" y="125" className="fill-[#4E5B50] dark:fill-[#BDCBBC]" fontSize="10">{date(report.start_date)}</text>
        <text x="352" y="125" textAnchor="end" className="fill-[#4E5B50] dark:fill-[#BDCBBC]" fontSize="10">{date(report.end_date)}</text>
      </svg>
      <details className="border-t border-[#E2E0D5] pt-1 dark:border-[#39473C]">
        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">View daily counts</summary>
        <div className="max-h-60 overflow-auto">
          <table className="w-full text-start text-xs"><caption className="sr-only">Daily UTC menu activity</caption>
            <thead><tr><th scope="col" className="text-left">UTC date</th><th scope="col" className="text-right">Menu opens</th><th scope="col" className="text-right">Dish views</th></tr></thead>
            <tbody>{report.daily.map(d=><tr key={d.date} className="border-t border-[#E2E0D5] tabular-nums dark:border-[#39473C]">
              <th scope="row" className="py-2 text-left font-normal">{date(d.date)}</th><td className="text-right">{fmt(d.menu_open)}</td><td className="text-right">{fmt(d.item_view)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </details>
    </> : <p className={'mt-4 '+muted}>No menu opens or dish views were recorded in this period.</p>}
  </section>;
}

export function ReportOrdersMix({ report, onOpen }: { report: OwnerOperationsReport; onOpen: () => void }) {
  const statuses = [
    { key:'submitted', label:'Submitted', bar:'bg-[#AA6B28] dark:bg-[#E3B36D]' },
    { key:'confirmed', label:'Confirmed', bar:'bg-[#6A7144] dark:bg-[#A9AE74]' },
    { key:'served', label:'Served', bar:'bg-[#3E6C53] dark:bg-[#85B095]' },
    { key:'cancelled', label:'Cancelled', bar:'bg-[#9A5957] dark:bg-[#D78F8B]' },
  ] as const;
  return <section className={card} aria-label="Order status summary">
    <h4 className="text-base font-bold">Order status mix</h4>
    <p className={muted}>Current status of batches created in the selected period.</p>
    {report.orders.batches === 0 ? <p className={'mt-4 '+muted}>No batches were recorded in this period.</p> :
      <dl className="mt-3 space-y-2.5">
        {statuses.map(({key,label,bar})=><div key={key} className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs"><dt>{label}</dt><dd className="font-bold tabular-nums">{fmt(report.orders[key])}</dd></div>
          <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-[#EDEDE6] dark:bg-[#303C32]">
            <span className={'grow-x block h-full rounded-full '+bar} style={{width:report.orders[key]/report.orders.batches*100+'%'}} />
          </span>
        </div>)}
      </dl>}
    <button type="button" onClick={onOpen} className="mt-2 min-h-11 rounded-sm text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81]">Open orders report</button>
  </section>;
}
