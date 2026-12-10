import {useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {withTableConnectionDeadline} from '../../lib/tableConnectionDeadline';
import {button,input} from './service';

type Stats={rating_count:number;average:number|null};
type State={status:'loading'|'unavailable'|'error'}|{status:'ready';data:Stats};
export default function MyWaiterRatings({restaurant}:{restaurant:string}){
 const [days,setDays]=useState<30|90>(30);
 const [retry,setRetry]=useState(0);
 const [state,setState]=useState<State>({status:'loading'});
 useEffect(()=>{
  if(!supabase){setState({status:'unavailable'});return;}
  const client=supabase,control=new AbortController();
  setState({status:'loading'});
  void withTableConnectionDeadline(async signal=>await client.rpc('foodlantern_my_waiter_ratings',{
    p_restaurant:restaurant,p_days:days,
  }).abortSignal(signal),control.signal).then(({data,error})=>{
    if(control.signal.aborted)return;
    if(error?.code==='PGRST202'){setState({status:'unavailable'});return;}
    if(error||!Number.isSafeInteger(data?.rating_count)||data.rating_count<0||
        (data.rating_count>0 && !(typeof data.average==='number'&&data.average>=1&&data.average<=5))) throw Error('No rating summary');
    setState({status:'ready',data});
   }).catch(()=>{if(!control.signal.aborted)setState({status:'error'});});
  return ()=>control.abort();
 },[restaurant,days,retry]);
 if(state.status==='unavailable')return null;
 return <section aria-label="My ratings" className="space-y-3 rounded-2xl border border-current/20 p-4">
  <div><h3 className="font-heading text-lg font-extrabold">My ratings</h3>
    <p className="text-sm">Your own waiter-service ratings. Guest details and comments aren’t shown here.</p></div>
  <label className="block text-sm font-semibold">Date range
    <select className={input} value={days} onChange={e=>setDays(e.target.value==='90'?90:30)}>
      <option value="30">Last 30 days</option><option value="90">Last 90 days</option>
    </select>
  </label>
  {state.status==='loading'&&<p role="status" className="text-sm">Loading your ratings…</p>}
  {state.status==='error'&&<div className="space-y-2">
    <p role="status" className="text-sm">Couldn’t load your ratings.</p>
    <button className={button} type="button" onClick={()=>setRetry(x=>x+1)}>Retry ratings</button>
  </div>}
  {state.status==='ready'&&(state.data.rating_count===0
    ?<p role="status" className="text-sm">No waiter ratings in this date range.</p>
    :<p role="status" className="text-sm tabular-nums"><strong className="text-xl">{state.data.average!.toFixed(2)} / 5</strong>
      {' · '}{state.data.rating_count} {state.data.rating_count===1?'rating':'ratings'}</p>)}
 </section>;
}
