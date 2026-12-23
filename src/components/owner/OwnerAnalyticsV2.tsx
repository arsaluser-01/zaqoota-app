import React,{useEffect,useId,useState} from 'react';
import { BarChart3,CalendarDays,Download,RefreshCw,ArrowUpRight,Info,ChevronDown,Printer,Search } from 'lucide-react';
import {analyticsCsv,fetchAnalyticsV2,localToday,reportGroups,reportView,type Report,type ReportId,type Days,type Chart,type Measure} from '../../lib/ownerAnalyticsV2';

const card='min-w-0 rounded-2xl border border-[#E0E4DB] bg-white dark:border-[#364639] dark:bg-[#1C2821]';
const muted='text-[#58685D] dark:text-[#B5C4B8]';
const focus='focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#876521] dark:focus-visible:outline-[#F6C66A]';
const control='min-h-11 rounded-xl border border-[#D9DFD2] bg-white px-3 py-2 text-sm font-semibold text-[#253B31] dark:border-[#405345] dark:bg-[#233229] dark:text-[#F8F3E8] '+focus;
const fmt=(n:number|null,unit:Measure['unit'])=>{
  if(n===null)return '—';
  const value=new Intl.NumberFormat('en-PK',{maximumFractionDigits:unit==='count'?0:unit==='PKR'?2:1}).format(n);
  return unit==='PKR'?'PKR '+value:unit==='minutes'?value+' min':unit==='rating'?value+' / 5':unit==='percent'?value+'%':value;
};
const shownDate=(v:string)=>new Intl.DateTimeFormat('en-PK',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Karachi'}).format(new Date(v+'T00:00:00+05:00'));
const shownTime=(v:string)=>new Intl.DateTimeFormat('en-PK',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Karachi'}).format(new Date(v));
const shortLabel=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v.slice(5):v;
function Metric({m,comparison}:{m:Measure;comparison:boolean}){
  const change=m.value!==null&&m.previous!==null&&m.previous>0?(m.value-m.previous)/m.previous*100:null;
  return <article className={card+' p-4'}>
    <p className={'text-xs font-semibold '+muted}>{m.label}</p>
    <p className="mt-2 font-heading text-2xl font-extrabold tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-3xl">{fmt(m.value,m.unit)}</p>
    {comparison&&m.previous!==null&&<p className={'mt-2 text-xs '+muted}>Prior period: {fmt(m.previous,m.unit)}{change!==null&&<span className="ml-2 font-bold">{change>0?'+':''}{change.toFixed(1)}%</span>}</p>}
  </article>;
}
function ChartPanel({chart}:{chart:Chart}){
  const id=useId(),[selection,setSelection]=useState<number|null>(null),[showAll,setShowAll]=useState(false);
  const temporal=chart.points.length>0&&chart.points.every(p=>/^\d{4}-\d{2}-\d{2}$/.test(p.label));
  const max=Math.max(1,...chart.points.map(p=>p.value));
  const selected=selection===null?null:chart.points[selection];
  const points=showAll||temporal?chart.points:chart.points.slice(0,8);
  const display=points.length>0&&points.some(p=>p.value>0);
  return <section aria-labelledby={id} className={card+' p-4 sm:p-5'}>
    <div className="flex items-start justify-between gap-3"><div><h4 id={id} className="font-heading text-base font-bold">{chart.title}</h4><p className={'mt-1 text-xs '+muted}>{temporal?'Daily activity · Pakistan time':'Recorded breakdown · selected period'}</p></div><BarChart3 className="size-5 shrink-0 text-[#876521] dark:text-[#F6C66A]" aria-hidden="true"/></div>
    {!display?<div role="status" className={'grid min-h-44 place-items-center text-center text-sm '+muted}>No recorded values in this period.</div>:temporal?
      <div className="mt-5">
        <div className="flex items-end justify-between gap-2 text-xs"><span className={muted}>Peak {fmt(max,chart.unit)}</span><span role="status" className="font-bold">{selected?shortLabel(selected.label)+' · '+fmt(selected.value,chart.unit):'Select a bar for its value'}</span></div>
        <div className="mt-2 overflow-x-auto pb-1">
          <div className="flex h-40 items-end gap-1 border-b border-[#C8D1C6] dark:border-[#46584B]" style={{minWidth:Math.max(220,points.length*15)}}>
            {points.map((p,i)=><button key={p.label} type="button" aria-label={p.label+': '+fmt(p.value,chart.unit)} title={p.label+': '+fmt(p.value,chart.unit)} aria-pressed={selection===i} onClick={()=>setSelection(i)} className={'group flex h-full min-w-[14px] flex-1 items-end rounded-t-sm '+focus}><span className={'w-full rounded-t-sm '+(selection===i?'bg-[#B47C26] dark:bg-[#F6C66A]':'bg-[#4C7964] dark:bg-[#779D84] group-hover:bg-[#B47C26]')} style={{height:Math.max(p.value>0?2:0,p.value/max*100)+'%'}}/></button>)}
          </div>
          <div className={'mt-1 flex justify-between text-xs '+muted}><span>{shortLabel(points[0].label)}</span><span>{shortLabel(points[points.length-1].label)}</span></div>
        </div>
      </div>:<div className="mt-3 space-y-1">
        {points.map((p,i)=><button type="button" aria-pressed={selection===i} key={p.label+'-'+i} onClick={()=>setSelection(i)} className={'w-full rounded-lg px-2 py-2 text-left hover:bg-[#F2F4EB] dark:hover:bg-[#2A3A30] '+focus+(selection===i?' ring-1 ring-[#B28B41]':'')}>
          <span className="flex justify-between gap-3 text-sm"><span className="min-w-0 [overflow-wrap:anywhere]">{p.label}</span><strong className="shrink-0 tabular-nums">{fmt(p.value,chart.unit)}</strong></span><span className="mt-1.5 block h-2 overflow-hidden rounded bg-[#E9EDE4] dark:bg-[#364639]"><span className={'block h-full rounded '+(selection===i?'bg-[#B47C26] dark:bg-[#F6C66A]':'bg-[#4C7964] dark:bg-[#779D84]')} style={{width:p.value/max*100+'%'}}/></span>
        </button>)}
        {chart.points.length>8&&<button type="button" className={control+' w-full'} onClick={()=>setShowAll(!showAll)}>{showAll?'Show less':'Show all recorded groups'}</button>}
      </div>}
    {chart.points.length>0&&<details className="mt-3 border-t border-[#E0E4DB] pt-2 dark:border-[#364639]"><summary className={'cursor-pointer py-2 text-xs font-bold '+focus}>Exact values <ChevronDown aria-hidden="true" className="inline size-3"/></summary><div className="max-h-60 overflow-auto"><table className="w-full text-sm"><thead><tr className={muted+' text-left'}><th className="py-2">Label</th><th className="py-2 text-right">Value</th></tr></thead><tbody>{chart.points.map((p,i)=><tr className="border-t border-[#E0E4DB] dark:border-[#364639]" key={p.label+'-'+i}><th scope="row" className="py-2 text-left font-normal">{p.label}</th><td className="py-2 text-right tabular-nums">{fmt(p.value,chart.unit)}</td></tr>)}</tbody></table></div></details>}
  </section>;
}
function DetailPanel({report,kind}:{report:Report;kind:'visits'|'activity'}){
  const [q,setQ]=useState(''),[expanded,setExpanded]=useState<string|null>(null);
  const filtered=report.visit_explorer.filter(v=>(v.table_key+' '+v.visit_id+' '+v.status).toLowerCase().includes(q.toLowerCase()));
  const events=report.recent_activity.filter(e=>e.action.toLowerCase().includes(q.toLowerCase()));
  return <section className={card+' p-4 sm:p-5'}><div className="flex flex-wrap items-center justify-between gap-3"><div><h4 className="font-heading font-bold">{kind==='visits'?'Visit history':'Recent order activity'}</h4><p className={'text-xs '+muted}>Latest 100 entries in this period.</p></div><label className={control+' inline-flex items-center gap-2'}><Search className="size-4" aria-hidden="true"/><input value={q} onChange={e=>setQ(e.target.value)} aria-label="Search report details" placeholder="Search records" className="w-36 min-w-0 bg-transparent outline-none"/></label></div>
    {kind==='visits'?<div className="mt-4 space-y-2">{filtered.length===0?<p className={muted+' text-sm'}>No matching visits.</p>:filtered.map(v=><article key={v.visit_id} className="rounded-xl border border-[#E0E4DB] dark:border-[#364639]"><button type="button" className={'flex w-full items-center justify-between gap-3 px-3 py-3 text-left '+focus} aria-expanded={expanded===v.visit_id} onClick={()=>setExpanded(expanded===v.visit_id?null:v.visit_id)}><span className="min-w-0"><strong className="block [overflow-wrap:anywhere]">Table {v.table_key}</strong><span className={'text-xs '+muted}>{shownTime(v.opened_at)} · {v.batches} batches</span></span><span className="flex shrink-0 items-center gap-2 text-xs font-bold">{v.status==='closed'?'Closed':'Open'}<ChevronDown className="size-4" aria-hidden="true"/></span></button>{expanded===v.visit_id&&<dl className="grid gap-2 border-t border-[#E0E4DB] px-3 py-3 text-sm dark:border-[#364639] sm:grid-cols-3"><div><dt className={muted}>Visit reference</dt><dd className="break-all font-medium">{v.visit_id}</dd></div><div><dt className={muted}>Closed</dt><dd>{v.closed_at?shownTime(v.closed_at):'Not closed'}</dd></div><div><dt className={muted}>Recorded bill value</dt><dd>{v.bill_minor===null?'No bill':fmt(v.bill_minor/100,'PKR')}</dd></div></dl>}</article>)}</div>:<div className="mt-4 overflow-auto"><table className="w-full text-sm"><thead><tr className={muted+' text-left'}><th className="py-2">Action</th><th className="py-2">Recorded</th></tr></thead><tbody>{events.map((e,i)=><tr key={i} className="border-t border-[#E0E4DB] dark:border-[#364639]"><td className="py-2 [overflow-wrap:anywhere]">{e.action}</td><td className="py-2">{shownTime(e.created_at)}</td></tr>)}</tbody></table>{!events.length&&<p className={muted+' text-sm'}>No matching events.</p>}</div>}
  </section>;
}
export function OwnerAnalyticsV2({restaurantId,restaurantName='Selected restaurant'}:{restaurantId:string;restaurantName?:string}){
  const [days,setDays]=useState<Days>(7),[end,setEnd]=useState(localToday),[section,setSection]=useState(0),[selected,setSelected]=useState<ReportId>('overview'),[compare,setCompare]=useState(true),[revision,setRevision]=useState(0);
  const key=restaurantId+':'+days+':'+end+':'+revision;
  const [state,setState]=useState<{key:string;report:Report|null;error:string|null}>({key:'',report:null,error:null});
  useEffect(()=>{const controller=new AbortController();fetchAnalyticsV2(restaurantId,days,end,controller.signal).then(report=>{if(!controller.signal.aborted)setState({key,report,error:null})}).catch(e=>{if(!controller.signal.aborted)setState({key,report:null,error:e instanceof Error?e.message:'Analytics could not be loaded.'})});return ()=>controller.abort()},[restaurantId,days,end,revision,key]);
  const loaded=state.key===key?state.report:null,error=state.key===key?state.error:null;
  const group=reportGroups[section],label=group.reports.find(x=>x.id===selected)?.label??group.reports[0].label;
  const view=loaded?reportView(loaded,selected):null;
  const selectGroup=(i:number)=>{setSection(i);setSelected(reportGroups[i].reports[0].id)};
  const exportCsv=()=>{if(!loaded)return;const url=URL.createObjectURL(new Blob([analyticsCsv(loaded,selected)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='daavaro-'+selected+'-'+loaded.start_date+'-'+loaded.end_date+'.csv';document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)};
  return <section className="@container min-w-0 space-y-4 text-[#253B31] dark:text-[#F8F3E8]">
    <header className={card+' overflow-hidden'}><div className="flex flex-wrap items-center justify-between gap-3 bg-[#152E2B] px-4 py-5 text-[#F8F3E8] sm:px-6">
      <div className="min-w-0"><p className="text-xs font-semibold tracking-widest text-[#F6C66A]">OWNER WORKSPACE</p><h2 className="mt-1 font-heading text-2xl font-extrabold">Reports &amp; analytics</h2><p className="mt-1 text-sm text-[#C5D5C9] [overflow-wrap:anywhere]">{restaurantName}</p></div>
      <div className="flex flex-wrap gap-2 print:hidden"><button type="button" disabled={!loaded} onClick={exportCsv} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#708B7C] px-3 text-sm font-bold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#F6C66A]"><Download className="size-4" aria-hidden="true"/> CSV</button><button type="button" disabled={!loaded} onClick={()=>window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#708B7C] px-3 text-sm font-bold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#F6C66A]"><Printer className="size-4" aria-hidden="true"/> Print</button></div></div>
      <div className="flex flex-wrap items-end gap-3 p-3 sm:p-4 print:hidden"><label className={'flex flex-col gap-1 text-xs font-bold '+muted}>Period<select className={control} value={days} onChange={e=>setDays(Number(e.target.value) as Days)}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></label><label className={'flex min-w-0 flex-col gap-1 text-xs font-bold '+muted}>Ending on<input className={control+' max-w-full'} type="date" value={end} max={localToday()} min={new Date(Date.parse(localToday())-365*86400000).toISOString().slice(0,10)} onChange={e=>{if(e.target.value&&e.target.validity.valid)setEnd(e.target.value)}}/></label><label className={control+' inline-flex items-center gap-2'}><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)} className="accent-[#4C7964]"/> Compare prior period</label><button type="button" className={control+' ml-auto inline-flex items-center gap-2'} onClick={()=>setRevision(r=>r+1)}><RefreshCw className="size-4" aria-hidden="true"/> Refresh</button></div>
      <p className={'border-t border-[#E0E4DB] px-4 py-3 text-xs dark:border-[#364639] '+muted}><CalendarDays className="mr-2 inline size-4" aria-hidden="true"/>{loaded?shownDate(loaded.start_date)+' – '+shownDate(loaded.end_date):'Selected '+days+' days'} · Pakistan time (PKT){loaded?.today_included?' · Today is partial':''}{compare&&loaded?' · Prior period has equal duration':''}</p>
    </header>
    <nav aria-label="Analytics sections" className={card+' flex gap-1 overflow-x-auto p-1.5 print:hidden'}>
      {reportGroups.map((g,i)=><button key={g.label} type="button" aria-pressed={i===section} onClick={()=>selectGroup(i)} className={'min-h-11 shrink-0 rounded-xl px-4 text-sm font-bold whitespace-nowrap '+focus+' '+(i===section?'bg-[#152E2B] text-[#F8F3E8] dark:bg-[#F6C66A] dark:text-[#152E2B]':'hover:bg-[#EDF1E7] dark:hover:bg-[#314238]')}>{g.label}</button>)}
    </nav>
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="font-heading text-xl font-extrabold">{label}</h3><p className={'mt-1 text-xs '+muted}>{group.label} / {label}</p></div>{group.reports.length>1&&<label className={'flex min-w-0 flex-col gap-1 text-xs font-bold print:hidden '+muted}>Report<select className={control+' max-w-full'} value={selected} onChange={e=>setSelected(e.target.value as ReportId)}>{group.reports.map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select></label>}</div>
    {error?<div role="alert" className={card+' p-6'}><p className="font-bold">Analytics could not be verified</p><p className={'mt-2 text-sm '+muted}>{error} Missing values are not shown as zero.</p><button className={control+' mt-4'} onClick={()=>setRevision(r=>r+1)}>Try again</button></div>:!view||!loaded?<div aria-busy="true" role="status" className={card+' grid min-h-48 place-items-center '+muted}>Loading verified restaurant activity…</div>:<>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 @min-[58rem]:grid-cols-4">{view.metrics.map(m=><Metric key={m.label} m={m} comparison={compare}/>)}</div>
      <div className="grid min-w-0 gap-3 @min-[52rem]:grid-cols-2">{view.charts.map((chart,i)=><ChartPanel key={selected+':'+chart.title+':'+i+':'+key} chart={chart}/>)}</div>
      {view.detail&&<DetailPanel key={selected+key} kind={view.detail} report={loaded}/>}
      {selected==='promotions'&&<div className={card+' min-h-44 p-6'}><h4 className="font-heading font-bold">Promotion tracking not available yet</h4><p className={'mt-2 text-sm '+muted}>Historical views, clicks and conversions will appear only after reliable event collection is implemented. No invented performance data.</p></div>}
      <aside className={card+' flex gap-3 p-4 text-sm '+muted}><Info className="size-5 shrink-0 text-[#876521] dark:text-[#F6C66A]" aria-hidden="true"/><p>{view.note}</p></aside>
      {selected==='overview'&&<div className="grid gap-2 sm:grid-cols-2 @min-[60rem]:grid-cols-3 print:hidden">{reportGroups.slice(1).map((g,i)=><button key={g.label} onClick={()=>selectGroup(i+1)} className={card+' flex min-h-14 items-center justify-between gap-2 p-3 font-bold text-left '+focus}>{g.label}<ArrowUpRight className="size-4" aria-hidden="true"/></button>)}</div>}
    </>}
  </section>;
}
