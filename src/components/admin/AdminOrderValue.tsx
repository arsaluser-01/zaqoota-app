import React, { useEffect, useId, useReducer } from 'react';
import { readOrderValueReport } from '../../lib/adminOrderValue';
import { initialOrderValue, updateOrderValue, visibleOrderValue } from '../../lib/adminOrderValueState';

const timestamp=(iso:string)=>new Date(iso).toLocaleString('en-PK',{timeZone:'Asia/Karachi'});
const money=(amount:string)=>amount.replace(/\B(?=(\d{3})+\.)/g,',');
const accessCodes=['42501','PGRST301','PGRST302','PGRST303'];
type Props = { restaurant:string; client:Parameters<typeof readOrderValueReport>[0]|null; onAccessLost:()=>void };

function ScopedOrderValue({ restaurant, client, onAccessLost }: Props) {
  const id=useId();
  const [state, dispatch]=useReducer(updateOrderValue,initialOrderValue);
  const {request, phase}=state;
  const report=visibleOrderValue(state);
  useEffect(()=>{
    if(!request)return;
    if(!client){dispatch({type:'failure',id:request.id});return;}
    let current=true;
    void readOrderValueReport(client,restaurant,request.days).then(data=>{
      if(current)dispatch({type:'success',id:request.id,report:data});
    },error=>{
      if(!current)return;
      const denied=accessCodes.includes(error?.code);
      dispatch({type:denied?'denied':'failure',id:request.id});
      if(denied)onAccessLost();
    });
    return ()=>{current=false;};
  },[request,client,restaurant,onAccessLost]);
  const statuses=[['Awaiting confirmation','submitted'],['Confirmed, not served','confirmed'],['Served','served'],['Cancelled','cancelled']] as const;
  const status=phase==='idle' ? 'Choose a period to load order values.'
    : phase==='loading' ? `Loading order values for the last ${request?.days} days.`
    : phase==='denied' ? 'Operator access must be verified again to read order values.'
    : phase==='error' ? `Couldn’t load order values for the last ${request?.days} days. ${report ? 'The last verified report for this period is still shown.' : 'No totals are shown for this period.'}`
    : `Order values loaded for the last ${request?.days} days.`;
  const refreshDisabled=phase==='loading'||phase==='denied';
  return <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 dark:border-[#2F3B32] dark:bg-[#1A201B]" aria-labelledby={id+'-heading'}>
    <h3 id={id+'-heading'} className="font-bold">In-app order value</h3>
    <p className="mt-1 text-sm">Orders placed through FoodLantern only. These amounts do not show payments collected, refunds, POS sales, or revenue.</p>
    <div role="group" aria-label="Order value period" className="flex flex-wrap gap-3">
      {([7,30] as const).map(days=><button type="button" key={days} aria-pressed={request?.days===days}
        aria-controls={id+'-report'} aria-disabled={phase==='denied'||(phase==='loading'&&request?.days===days)}
        className={`min-h-11 underline ${request?.days===days?'font-bold':''}`}
        onClick={()=>{if(phase!=='denied')dispatch({type:'load',days});}}>Last {days} days</button>)}
    </div>
    <p role="status" aria-live="polite" aria-atomic="true" className="text-sm">{status}</p>
    {request&&<button type="button" aria-controls={id+'-report'} aria-disabled={refreshDisabled}
      className="min-h-11 underline aria-disabled:opacity-60"
      onClick={()=>{if(!refreshDisabled)dispatch({type:'load',days:request.days});}}>
      Refresh selected report
    </button>}
    <div id={id+'-report'} aria-busy={phase==='loading'}>
      {report&&<>
        {phase!=='ready'&&<p className="text-sm font-semibold">Last verified report, not current. Ended {timestamp(report.end)} PKT.</p>}
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          {statuses.map(([label,key])=><div key={key}><dt>{label}</dt><dd className="font-semibold">{report.counts[key]} batches</dd></div>)}
        </dl>
        {report.amounts.length>0&&<ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {report.amounts.map(row=><li key={row.currency} className="rounded-xl border border-[#C5A059]/40 p-3">
            <h4 className="font-semibold">{row.currency}</h4>
            <dl className="text-sm">
              {statuses.map(([label,key])=>key!=='cancelled'&&<div key={key} className="flex flex-wrap justify-between gap-2">
                <dt>{label}</dt><dd className="break-all">{money(row[key])}</dd>
              </div>)}
            </dl>
          </li>)}
        </ul>}
        {!report.amounts.length&&<p className="text-sm">No non-cancelled order amounts recorded in this period.</p>}
        <p className="mt-2 text-xs">Cancelled amounts are excluded. Uses each batch’s current status and the date it was placed. {timestamp(report.start)} to {timestamp(report.end)} PKT.</p>
      </>}
    </div>
  </section>;
}

export default function AdminOrderValue(props:Props) {
  return <ScopedOrderValue key={props.restaurant.toLowerCase()} {...props}/>;
}
