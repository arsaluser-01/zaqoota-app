import React, { useEffect, useState } from 'react';
import { readOrderValueReport, type OrderValueDays, type OrderValueReport } from '../../lib/adminOrderValue';

const timestamp=(iso:string)=>new Date(iso).toLocaleString('en-PK',{timeZone:'Asia/Karachi'});
const money=(amount:string)=>amount.replace(/\B(?=(\d{3})+\.)/g,',');
export default function AdminOrderValue({ restaurant, client, onAccessLost }: {
  restaurant:string;client:Parameters<typeof readOrderValueReport>[0]|null;onAccessLost:()=>void;
}){
  const [days,setDays]=useState<OrderValueDays>(7);
  const [attempt,setAttempt]=useState(0);
  const [state,setState]=useState<{kind:'idle'|'loading'|'error'}|{kind:'ready';data:OrderValueReport}>({kind:'idle'});
  function load(period:OrderValueDays){
    setDays(period);setState({kind:'loading'});setAttempt(n=>n+1);
  }
  useEffect(()=>{
    if(!attempt)return;
    if(!client){setState({kind:'error'});return;}
    let current=true;
    void readOrderValueReport(client,restaurant,days).then(data=>{
      if(current)setState({kind:'ready',data});
    },error=>{
      if(!current)return;
      setState({kind:'error'});
      if(['42501','PGRST301','PGRST302','PGRST303'].includes(error?.code))onAccessLost();
    });
    return ()=>{current=false;};
  },[attempt,client,restaurant,days,onAccessLost]);
  const statuses=[['Awaiting confirmation','submitted'],['Confirmed, not served','confirmed'],['Served','served'],['Cancelled','cancelled']] as const;
  return <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 dark:border-[#2F3B32] dark:bg-[#1A201B]" aria-labelledby="admin-order-value">
    <h3 id="admin-order-value" className="font-bold">In-app order value</h3>
    <p className="mt-1 text-sm">Orders placed through FoodLantern only. These amounts do not show payments collected, refunds, POS sales, or revenue.</p>
    <div className="flex flex-wrap gap-3">
      {([7,30] as const).map(period=><button type="button" key={period} aria-pressed={state.kind!=='idle'&&days===period}
        className={`min-h-11 underline ${state.kind!=='idle'&&days===period?'font-bold':''}`} onClick={()=>load(period)}>Last {period} days</button>)}
    </div>
    {state.kind==='loading'&&<p role="status">Loading order values…</p>}
    {state.kind==='error'&&<><p role="status">Couldn’t load order values.</p><button type="button" className="min-h-11 underline" onClick={()=>load(days)}>Retry order values</button></>}
    {state.kind==='ready'&&<>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        {statuses.map(([label,key])=><div key={key}><dt>{label}</dt><dd className="font-semibold">{state.data.counts[key]} batches</dd></div>)}
      </dl>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {state.data.amounts.map(row=><li key={row.currency} className="rounded-xl border border-[#C5A059]/40 p-3">
          <h4 className="font-semibold">{row.currency}</h4>
          <dl className="text-sm">
            {statuses.slice(0,3).map(([label,key])=>key!=='cancelled'&&<div key={key} className="flex flex-wrap justify-between gap-2">
              <dt>{label}</dt><dd className="break-all">{money(row[key])}</dd>
            </div>)}
          </dl>
        </li>)}
      </ul>
      {!state.data.amounts.length&&<p className="text-sm">No non-cancelled order amounts recorded in this period.</p>}
      <p className="mt-2 text-xs">Cancelled amounts are excluded. Uses each batch’s current status and the date it was placed. {timestamp(state.data.start)} to {timestamp(state.data.end)} PKT.</p>
    </>}
  </section>;
}
