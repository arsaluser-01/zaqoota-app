import {useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {loyaltyButton,loyaltyField,loyaltyPanel} from '../../lib/loyalty';
type Mode='none'|'inclusive'|'exclusive';
const modeName={none:'No tax',inclusive:'Already included in menu prices',exclusive:'Added to menu prices'};
export default function OwnerBillSettings({restaurant}:{restaurant:string}){
 const [mode,setMode]=useState<Mode|''>('');
 const [rate,setRate]=useState('');
 const [waiter,setWaiter]=useState(false);
 const [available,setAvailable]=useState(false);
 const [enabled,setEnabled]=useState(false);
 const [reviewed,setReviewed]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 useEffect(()=>{
  let current=true;
  void supabase?.rpc('foodlantern_owner_bill_settings',{p_restaurant:restaurant}).then(({data,error})=>{
   if(!current)return;
   if(error||!data){if(error?.code!=='PGRST202')setMessage('Could not read bill settings.');return;}
   setAvailable(true);setEnabled(Boolean(data.enabled));setMode(data.tax_mode??'');
   setRate(data.tax_basis_points!=null?(data.tax_basis_points/100).toFixed(2):'');
   setWaiter(data.waiter_can_attest===true);
  });
  return()=>{current=false;};
 },[restaurant]);
 const numeric=/^\d{1,3}(\.\d{1,2})?$/.test(rate)?Number(rate):NaN;
 const bps=mode==='none'?0:Math.round(numeric*100);
 const valid=!!mode&&(mode==='none'||(numeric>0&&numeric<=100));
 function touch(){setReviewed(false);setMessage('');}
 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(!supabase||!valid||busy)return;
  if(!reviewed){setReviewed(true);return;}
  setBusy(true);setMessage('');
  try{
   const {data,error}=await supabase.rpc('foodlantern_owner_bill_settings',{
     p_restaurant:restaurant,p_tax_mode:mode,p_tax_basis_points:bps,p_waiter_can_attest:waiter});
   if(error||data?.status!=='saved')throw new Error('Not saved');
   setEnabled(true);setReviewed(false);setMessage('Bill settings saved.');
  }catch{setMessage('Could not verify the save. Reopen settings before trying again.');setReviewed(false);}
  finally{setBusy(false);}
 }
 if(!available)return message?<p role="status">{message}</p>:null;
 return <section className={loyaltyPanel}>
   <h3 className="font-bold">Bills and payment confirmation</h3>
   <p className="text-sm">{enabled?'Enabled for new visits.':'Not enabled. Review and save to enable for new visits.'} Match the tax setup in your restaurant’s POS.</p>
   <form className="space-y-2" onSubmit={submit}>
    <fieldset disabled={busy} className="space-y-2">
     <label className="block">Menu price tax setup
      <select className={loyaltyField} value={mode} onChange={e=>{setMode(e.target.value as Mode|'');touch();}}>
       <option value="">Choose tax setup</option>
       {Object.entries(modeName).map(([k,text])=><option key={k} value={k}>{text}</option>)}
      </select>
     </label>
     {mode&&mode!=='none'&&<label className="block">Tax rate (%)
       <input className={loyaltyField} inputMode="decimal" value={rate} maxLength={6} onChange={e=>{setRate(e.target.value);touch();}}/>
     </label>}
     <label className="flex gap-2"><input type="checkbox" checked={waiter} onChange={e=>{setWaiter(e.target.checked);touch();}}/>Allow assigned waiters to confirm full payment</label>
     {reviewed&&<p role="status">Review: {mode&&modeName[mode]}{bps>0?' at '+numeric+'%':''}. {waiter?'Assigned waiters can confirm payment on eligible visits.':'Only owners and managers can confirm payment.'} Existing tax snapshots stay unchanged.</p>}
     <button className={loyaltyButton} type="submit" disabled={!valid||busy}>{reviewed?'Save bill settings':'Review bill settings'}</button>
    </fieldset>
   </form>
   {message&&<p role="status">{message}</p>}
 </section>;
}
