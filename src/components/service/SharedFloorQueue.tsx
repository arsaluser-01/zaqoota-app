import {attentionStyles} from './waiterAttention';
import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {withTableConnectionDeadline} from '../../lib/tableConnectionDeadline';
import {button} from './service';
type Waiting={table:string;waiting_orders:number;waiting_requests:number;new_orders?:number;confirmed_orders?:number;handover_requests?:number;bill_requests?:number;since:string};
type Result={status:string;waiting?:Waiting[]};
const label:Record<string,string>={
 already_covered:'Another waiter is already covering that table.',
 not_available:'You must be marked available to take a table.',
 no_work:'This table no longer has unattended work.',
 unavailable:'Shared floor is unavailable for your current shift.',
};
function ageLabel(since:string){
 const elapsed=Date.now()-Date.parse(since);
 if(!Number.isFinite(elapsed)||elapsed<0)return null;
 const minutes=Math.floor(elapsed/60000);
 return minutes===0?'Just arrived':minutes+' min since first work';
}
function workLabel(row:Waiting) {
 const plural=(count:number|undefined,single:string,multiple:string)=>count ? count+' '+(count===1?single:multiple):null;
 return [
   plural(row.new_orders,'new order','new orders'),
   plural(row.confirmed_orders,'confirmed order','confirmed orders'),
   row.new_orders===undefined?plural(row.waiting_orders,'open batch','open batches'):null,
   plural(row.waiting_requests,'new request','new requests'),
   plural(row.bill_requests,'bill','bills'),
   plural(row.handover_requests,'manager handover','manager handovers'),
 ].filter(Boolean).join(' · ');
}
export default function SharedFloorQueue({restaurant,tableScope='',onClaimed}:{
 restaurant:string;tableScope?:string;onClaimed:()=>void;
}){
 const [enabled,setEnabled]=useState(false);
 const [waiting,setWaiting]=useState<Waiting[]>([]);
 const [busy,setBusy]=useState<string|null>(null);
 const [note,setNote]=useState('');
 const [stale,setStale]=useState(false);
 const lease=useRef<AbortController|null>(null);
 const revision=useRef(0);
 const heading=useRef<HTMLHeadingElement|null>(null);
 const refresh=useRef<()=>Promise<void>>(async()=>{});
 const working=useRef(false);
 useEffect(()=>{
  const ctl=new AbortController();
  lease.current=ctl;
  let request=false;
  let rerun=false;
  let implemented=true;
  refresh.current=async()=>{
   if(!supabase||ctl.signal.aborted||document.hidden||working.current||!implemented)return;
   if(request){rerun=true;return;}
   request=true;const epoch=revision.current;
   try{
    const {data,error}=await withTableConnectionDeadline(async signal=>await supabase!.rpc('foodlantern_shared_floor',{
      p_restaurant:restaurant,p_claim_table:null,
    }).abortSignal(signal),ctl.signal);
    if(ctl.signal.aborted||epoch!==revision.current)return;
    if(error?.code==='PGRST202'){implemented=false;return;}
    if(error)throw error;
    const result=data as Result;
    setEnabled(result?.status==='ready');setWaiting(Array.isArray(result?.waiting)?result.waiting:[]);setStale(false);
   }catch{if(!ctl.signal.aborted&&epoch===revision.current)setStale(true);}
   finally{request=false;if(rerun){rerun=false;void refresh.current();}}
  };
  void refresh.current();
  const onRefresh=()=>void refresh.current();
  const interval=window.setInterval(onRefresh,15000);
  window.addEventListener('online',onRefresh);document.addEventListener('visibilitychange',onRefresh);
  return()=>{
   ctl.abort();window.clearInterval(interval);
   window.removeEventListener('online',onRefresh);document.removeEventListener('visibilitychange',onRefresh);
  };
 },[restaurant]);
 async function claim(table:string){
  const current=lease.current;
  if(!supabase||!current||current.signal.aborted||working.current||stale)return;
  working.current=true;revision.current++;setBusy(table);setNote('');
  try{
   const {data,error}=await withTableConnectionDeadline(async signal=>await supabase!.rpc('foodlantern_shared_floor',{
     p_restaurant:restaurant,p_claim_table:table,
   }).abortSignal(signal),current.signal);
   if(current.signal.aborted)return;
   if(error)throw error;
   if(data?.status==='claimed'){
    heading.current?.focus();
    setWaiting(previous=>previous.filter(row=>row.table!==table));
    setNote('You’re covering Table '+table+'.');onClaimed();
   }else setNote(label[data?.status]??'Couldn’t take that table.');
  }catch{
   if(!current.signal.aborted){
    setNote('Couldn’t verify the claim. Refresh to check your orders before trying again.');setStale(true);onClaimed();
   }
  }finally{
   if(!current.signal.aborted){working.current=false;setBusy(null);void refresh.current();}
  }
 }
 if(!enabled)return null;
 const visible=tableScope?waiting.filter(row=>row.table===tableScope):waiting;
 return <section className={'space-y-2 rounded-xl border p-3 '+attentionStyles.new.surface} aria-label="Shared floor">
   <h3 ref={heading} tabIndex={-1} className="text-sm font-bold">Needs a waiter</h3>
   <p className="text-xs">Uncovered work. Take a table to see its orders and requests. A manager may need to hand over an accepted request.</p>
   {note&&<p role="status" className="text-sm">{note}</p>}
   {stale&&<p role="status" className="text-sm">Couldn’t refresh the floor. Wait for an updated list before claiming.</p>}
   {stale&&<button type="button" className={button} onClick={()=>void refresh.current()}>Refresh Shared floor</button>}
   {visible.length===0?<p className="text-sm">No uncovered tables need attention.</p>:<ul className="space-y-2">
   {visible.map(row=><li key={row.table} className="flex flex-wrap items-center justify-between gap-2">
     <div><p className="font-semibold">Table {row.table}</p><p className="text-sm">
       {workLabel(row)}</p>
       {ageLabel(row.since)&&<p className="text-xs">{ageLabel(row.since)}</p>}</div>
     <button type="button" className={button} aria-label={'Take Table '+row.table} disabled={busy!==null||stale}
       onClick={()=>void claim(row.table)}>{busy===row.table?'Taking table…':'Take table'}</button>
   </li>)}</ul>}
 </section>;
}
