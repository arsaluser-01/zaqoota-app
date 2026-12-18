import {useCallback,useEffect,useRef,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {withTableConnectionDeadline} from '../../lib/tableConnectionDeadline';
import {isLoyaltyCredential} from '../../lib/loyalty';
import LoyaltyQrScanner from '../LoyaltyQrScanner';
import {ready,VisitBillTotals,type GuestBill} from './CustomerVisitBill';
import {button} from './service';

type View=(GuestBill|{status:'pending_orders'|'needs_review'|'no_billable_items'|'quote_changed';bill?:unknown})&{can_confirm?:boolean};
type Props={restaurant:string;session:string;attest:boolean;canIssue:boolean;onChanged:()=>void};
const note:Record<string,string>={
 pending_orders:'Serve or cancel the remaining orders before issuing a bill.',
 needs_review:'The bill needs manager review before payment can be confirmed.',
 no_billable_items:'There are no served items on this bill.',
 quote_changed:'The bill changed. Check the updated total against the POS again.',
 unavailable:'Bill information is unavailable.',
 payment_required:'The visit has no confirmed payment.',
 already_awarded:'A stamp was already awarded for this visit.',
 invalid_code:'That code is invalid, expired, or not a Stamp code.',
 disabled:'Loyalty is unavailable.',
 ineligible:'This visit is not eligible for a loyalty stamp.',
};
export default function StaffVisitBill({restaurant,session,attest,canIssue,onChanged}:Props){
 const [view,setView]=useState<View|null>(null);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [scanning,setScanning]=useState(false);
 const [code,setCode]=useState('');
 const [awardReady,setAwardReady]=useState(false);
 const [awarded,setAwarded]=useState(false);
 const [verifyPayment,setVerifyPayment]=useState(false);
 const generation=useRef(0);
 const active=useRef(false);
 const connection=useRef<AbortController|null>(null);
 const needsReconcile=useRef(false);
 const refreshed=useRef(onChanged);
 const [checking,setChecking]=useState(true);
 const codeInput=useRef<HTMLInputElement>(null);
 const [refreshKey,setRefreshKey]=useState(0);

 useEffect(()=>{refreshed.current=onChanged;},[onChanged]);
 useEffect(()=>{
  const control=new AbortController();
  connection.current=control;
  active.current=true;
  const epoch=++generation.current;
  setChecking(true);
  const client=supabase;
  async function read(){
   try{
    if(!client)throw new Error('Bill connection unavailable');
    const {data,error}=await withTableConnectionDeadline(async signal=>client.rpc('foodlantern_staff_bill',{
     p_restaurant:restaurant,p_session:session,p_action:'status',p_quote:null,
    }).abortSignal(signal),control.signal);
    if(!active.current||epoch!==generation.current)return;
    if(error||!data)throw error??new Error('Bill status unavailable');
    setView(data as View);
    if(needsReconcile.current){
     needsReconcile.current=false;
     setMessage('');
     refreshed.current();
    }
   }catch{
    if(active.current&&epoch===generation.current){
     setView(null);
     setMessage(needsReconcile.current
      ? 'The previous action’s result is still unknown. Refresh the bill before trying again.'
      : 'Couldn’t read the bill. Refresh before continuing.');
    }
   }finally{if(active.current&&epoch===generation.current)setChecking(false);}
  }
  void read();
  return()=>{active.current=false;generation.current++;control.abort();};
 },[restaurant,session,refreshKey]);

 async function billAction(action:'issue'|'confirm'|'report_mismatch'|'resolve_mismatch'){
  const client=supabase,control=connection.current;
  if(!client||!control||!view||busy||checking||needsReconcile.current)return;
  const epoch=++generation.current;
  const reviewed=view?.status==='issued'&&ready(view.bill)?view.bill:null;
  if(action==='confirm'&&(!reviewed||!verifyPayment||!(view?.can_confirm??attest)))return;
  setBusy(true);setMessage('');setVerifyPayment(false);
  try{
   const {data,error}=await withTableConnectionDeadline(async signal=>client.rpc('foodlantern_staff_bill',{p_restaurant:restaurant,p_session:session,
    p_action:action,p_quote:action==='confirm'?reviewed:null}).abortSignal(signal),control.signal);
   if(!active.current||epoch!==generation.current)return;
   if(error||!data)throw error??new Error('Bill outcome unknown');
   if(data?.status==='paid'){setMessage('Payment confirmed and visit closed.');onChanged();setRefreshKey(x=>x+1);}
   else if(data?.status==='issued'||data?.status==='needs_review'){setView(data as View);onChanged();}
   else {setMessage(note[data?.status]??'Couldn’t confirm the bill.');if(data?.status==='quote_changed')setRefreshKey(x=>x+1);}
  }catch{
   if(active.current&&epoch===generation.current){
    needsReconcile.current=true;
    setView(null);setMessage('Couldn’t verify the result. Refresh the bill before trying again.');
   }
  }finally{if(active.current&&epoch===generation.current)setBusy(false);}
 }
 const updateCode=useCallback((value:string)=>{setCode(value);setAwardReady(false);setMessage('');},[]);
 const closeScanner=useCallback(()=>{setScanning(false);codeInput.current?.focus();},[]);
 const scanCode=useCallback((value:string)=>{
  updateCode(value);
  closeScanner();
 },[updateCode,closeScanner]);
 async function award(confirm:boolean){
  const client=supabase,control=connection.current;
  if(!client||!control||busy||checking||needsReconcile.current||!isLoyaltyCredential(code.trim())||(confirm&&!awardReady))return;
  const epoch=++generation.current;
  setBusy(true);setMessage('');
  try{
   const {data,error}=await withTableConnectionDeadline(async signal=>client.rpc('foodlantern_staff_visit_award',{p_restaurant:restaurant,p_session:session,p_code:code.trim(),p_confirm:confirm}).abortSignal(signal),control.signal);
   if(!active.current||epoch!==generation.current)return;
   if(error||!data)throw error??new Error('Loyalty outcome unknown');
   if(data?.status==='valid')setAwardReady(true);
   else {
    setAwardReady(false);
    if(data?.status==='confirmed'||data?.status==='already_awarded'){
      setMessage(data.status==='confirmed'?'One stamp awarded for this visit.':note.already_awarded);
      setAwarded(true);setCode('');onChanged();
    }else setMessage(note[data?.status]??'Couldn’t verify this loyalty code.');
   }
  }catch{if(active.current&&epoch===generation.current){
   setAwardReady(false);
   if(confirm){
    needsReconcile.current=true;
    setView(null);
    setMessage('Couldn’t verify whether a stamp was awarded. Refresh the bill before trying again.');
   }else setMessage('Couldn’t check the code. Try checking it again before confirming.');
  }}finally{if(active.current&&epoch===generation.current)setBusy(false);}
 }
 return <section className="space-y-3 rounded-xl border border-current/25 p-3 text-sm" aria-label="Visit bill">
  {message&&<p role="status">{message}</p>}
  {view?.status==='requested'&&<p role="status" className="font-semibold">The diner asked for the bill.</p>}
  {(view?.status==='not_requested'||view?.status==='requested')&&<button type="button" className={button}
    disabled={busy||!canIssue} onClick={()=>void billAction('issue')}>Show bill to diner</button>}
  {view?.status==='issued'&&ready(view.bill)&&<>
   <VisitBillTotals bill={view.bill}/>
   <p>The restaurant POS still issues the official receipt.</p>
   {(view.can_confirm??attest)?<><label className="flex gap-2"><input type="checkbox" checked={verifyPayment} onChange={e=>setVerifyPayment(e.target.checked)}/>
    The POS total matches and the customer paid in full.</label>
    <button type="button" className={button} disabled={!verifyPayment||busy||!canIssue} onClick={()=>void billAction('confirm')}>Confirm paid &amp; close</button></>:
    <p>An owner or manager must confirm payment.</p>}
   <button type="button" className={button} disabled={busy} onClick={()=>void billAction('report_mismatch')}>Flag POS total mismatch</button>
  </>}
  {view?.status==='needs_review'&&<>
   <p role="status">POS total mismatch. Payment confirmation is paused.</p>
   {attest&&<button type="button" className={button} disabled={busy}
     onClick={()=>void billAction('resolve_mismatch')}>Mark POS mismatch reviewed</button>}
  </>}
  {view?.status==='closed_unpaid'&&<p>Visit closed without a recorded payment.</p>}
  {view?.status==='paid'&&<>
   <p className="font-semibold">Payment confirmed by restaurant staff.</p>
   {ready(view)&&<VisitBillTotals bill={view}/>}
   {view.stamp_awarded||awarded?<p>One stamp was awarded for this visit.</p>:view.stamp_eligible&&<>
    <label className="block">Customer’s one-time Stamp code <input ref={codeInput} className="block min-h-11 w-full rounded-lg border border-current/25 px-3"
      value={code} disabled={busy} maxLength={36} autoComplete="off" onChange={e=>updateCode(e.target.value)}/></label>
    {scanning?<LoyaltyQrScanner onCode={scanCode} onClose={closeScanner}/>:
      <button type="button" className={button} disabled={busy} onClick={()=>setScanning(true)}>Scan loyalty QR</button>}
    <button type="button" className={button} disabled={busy||scanning||!isLoyaltyCredential(code.trim())}
      onClick={()=>void award(awardReady)}>{awardReady?'Award 1 stamp':'Check code'}</button>
   </>}
  </>}
  {!view&&<button className={button} type="button" disabled={busy||checking}
    onClick={()=>setRefreshKey(x=>x+1)}>{checking?'Checking bill…':'Refresh bill'}</button>}
 </section>;
}
