import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {button,input} from './service';
type Mode='fixed'|'shared';
export default function FloorModeSettings({restaurant}:{restaurant:string}){
 const [confirmed,setConfirmed]=useState<Mode|null>(null);
 const [choice,setChoice]=useState<Mode>('fixed');
 const [review,setReview]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const alive=useRef(false);
 useEffect(()=>{
  alive.current=true;
  let current=true;
  void supabase?.rpc('foodlantern_floor_mode',{p_restaurant:restaurant,p_mode:null}).then(({data,error})=>{
   if(!current||error||!['fixed','shared'].includes(data?.mode))return;
   setConfirmed(data.mode);setChoice(data.mode);
  });
  return()=>{current=false;alive.current=false;};
 },[restaurant]);
 async function save(){
  if(!supabase||confirmed===null||choice===confirmed||busy)return;
  if(!review){setReview(true);return;}
  setBusy(true);setMessage('');
  try{
   const {data,error}=await supabase.rpc('foodlantern_floor_mode',{p_restaurant:restaurant,p_mode:choice});
   if(!alive.current)return;
   if(error)throw error;
   if(data?.status==='active_coverage')
    setMessage('Shared coverage still has open work. Finish or hand over those tables before switching back.');
   else if(data?.status==='saved'&&data.mode===choice){
    setConfirmed(choice);setMessage(choice==='shared'?'Shared floor enabled.':'Fixed tables enabled.');
   }else setMessage('Couldn’t confirm the change. Check the current setting before trying again.');
  }catch{
   if(alive.current){setConfirmed(null);setMessage('Couldn’t confirm the change. Reopen Team & assignments to check the current setting.');}
  }finally{if(alive.current){setBusy(false);setReview(false);}}
 }
 if(!confirmed&&!message)return null;
 return <section className="space-y-3 rounded-2xl border border-current/20 p-4" aria-label="Table coverage">
  <h3 className="font-bold">Table coverage</h3>
  <p className="text-sm">Fixed tables keeps manager assignments. Shared floor also lets available waiters take uncovered tables. Your fixed assignments are kept in either mode.</p>
  {confirmed&&<label className="block text-sm font-semibold">Routing mode
   <select className={input} value={choice} disabled={busy} onChange={e=>{setChoice(e.target.value as Mode);setReview(false);setMessage('');}}>
    <option value="fixed">Fixed tables</option><option value="shared">Shared floor</option>
   </select>
  </label>}
  {review&&<p role="status" className="text-sm">Switch to {choice==='shared'?'Shared floor':'Fixed tables'}? This changes how staff pick up uncovered tables, not who has a fixed assignment.</p>}
  {confirmed&&<button type="button" className={button} disabled={busy||choice===confirmed} onClick={()=>void save()}>{review?'Confirm routing mode':'Review routing change'}</button>}
  {message&&<p role="status" className="text-sm">{message}</p>}
 </section>;
}
