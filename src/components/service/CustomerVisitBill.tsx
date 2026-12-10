import {useEffect,useRef,useState,type Ref} from 'react';
import {withTableConnectionDeadline} from '../../lib/tableConnectionDeadline';
import {getGuestVisitBill} from '../../lib/tableOrders';

export type Bill = {
 currency:string; tax_mode:'none'|'exclusive'|'inclusive';
 menu_subtotal_minor:number; discounts_minor:number; tax_minor:number; total_minor:number;
};
export type GuestBill = {status:'unavailable'|'not_requested'|'requested'|'closed_unpaid'|'needs_review'} |
 {status:'issued';bill?:{status:string}&Partial<Bill>} | ({status:'paid';stamp_eligible:boolean;stamp_awarded:boolean}&Bill);
const keys=['menu_subtotal_minor','discounts_minor','tax_minor','total_minor'] as const;
export const ready=(v:unknown):v is Bill=>{
 if (!v || typeof v!=='object') return false;
 const x=v as Partial<Bill>;
 return typeof x.currency==='string' && /^[A-Z]{3}$/.test(x.currency) &&
   (x.tax_mode==='inclusive'||x.tax_mode==='exclusive'||x.tax_mode==='none') &&
   keys.every(key=>Number.isSafeInteger(x[key]) && x[key]!>=0);
};
const money=(amount:number,currency:string)=>new Intl.NumberFormat(undefined,{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(amount/100);

export function VisitBillTotals({bill}:{bill:Bill}){
 return <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 tabular-nums">
  <dt>{bill.tax_mode==='inclusive'?'Subtotal (tax included)':'Subtotal'}</dt><dd>{money(bill.menu_subtotal_minor,bill.currency)}</dd>
  <dt>Discounts</dt><dd>{money(-bill.discounts_minor,bill.currency)}</dd>
  <dt>{bill.tax_mode==='inclusive'?'Tax included in total':'Tax'}</dt><dd>{money(bill.tax_minor,bill.currency)}</dd>
  <dt className="font-semibold">Total</dt><dd className="font-semibold">{money(bill.total_minor,bill.currency)}</dd>
 </dl>;
}
type BillFailure = 'read' | 'request';
export function GuestBillRecovery({ failure, hasBill, checking, onRetry, buttonRef }: {
 failure:BillFailure;hasBill:boolean;checking:boolean;onRetry:()=>void;buttonRef?:Ref<HTMLButtonElement>;
}) {
 const message = failure === 'request'
  ? 'Couldn’t confirm whether the bill request reached staff. Check the bill status before requesting again.'
  : hasBill ? 'Couldn’t refresh the bill. Showing your last confirmed bill.' : 'Couldn’t check your bill.';
 return <div className="space-y-2">
  <p role="status">{message}</p>
  <button type="button" ref={buttonRef} aria-disabled={checking} onClick={()=>{if(!checking)onRetry()}}
    className="min-h-11 rounded-lg border border-current/30 px-3 font-semibold focus-visible:outline-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81] aria-disabled:opacity-50">
    {checking?'Checking bill status…':'Retry bill status'}
  </button>
 </div>;
}

const hasVisibleBill = (bill:GuestBill|null): boolean =>
 !!bill && bill.status!=='unavailable' && bill.status!=='closed_unpaid';

export default function CustomerVisitBill({code,table,loyaltyAvailable}: {code:string;table:string;loyaltyAvailable:boolean}){
 const [status,setStatus]=useState<GuestBill|null>(null);
 const [checking,setChecking]=useState(false);
 const [failure,setFailure]=useState<BillFailure|null>(null);
 const [showReadResult,setShowReadResult]=useState(false);
 const heading=useRef<HTMLHeadingElement>(null);
 const retryButton=useRef<HTMLButtonElement>(null);
 const load=useRef<(request?:boolean,manual?:boolean)=>void>(()=>{});
 useEffect(()=>{
  const control=new AbortController();
  let busy=false;
  let queuedRequest=false;
  let manualWaiting=false;
  async function refresh(request=false,manual=false){
   if(control.signal.aborted||(!request&&!manual&&document.hidden)) return;
   if(manual){manualWaiting=true;setChecking(true);}
   if(busy){
    if(request){queuedRequest=true;setChecking(true);}
    return;
   }
   busy=true;
   if(request)setChecking(true);
   try{
    const view=await withTableConnectionDeadline(signal=>getGuestVisitBill(code,table,request,signal),control.signal);
    if(!control.signal.aborted){
     const hadRetryFocus=retryButton.current!==null&&retryButton.current===document.activeElement;
     if(manualWaiting||hadRetryFocus)setShowReadResult(true);
     if(hadRetryFocus)heading.current?.focus({preventScroll:true});
     setStatus(view);
     setFailure(null);
    }
   }catch{
    if(!control.signal.aborted)setFailure(previous=>request?'request':previous??'read');
   }finally{
    busy=false;
    if(!control.signal.aborted){
     if(queuedRequest){queuedRequest=false;void refresh(true);}
     else if(request||manualWaiting){manualWaiting=false;setChecking(false);}
    }
   }
  }
  load.current=(request=false,manual=false)=>void refresh(request,manual);
  void refresh();
  const recheck=()=>void refresh();
  const timer=window.setInterval(recheck,10000);
  document.addEventListener('visibilitychange',recheck);
  window.addEventListener('online',recheck);
  return ()=>{
   load.current=()=>{};
   control.abort(); window.clearInterval(timer);
   document.removeEventListener('visibilitychange',recheck); window.removeEventListener('online',recheck);
  }
 },[code,table]);

 const visibleBill=hasVisibleBill(status);
 if(!visibleBill&&!showReadResult&&(!failure||status?.status==='unavailable'||status?.status==='closed_unpaid'))return null;
 return <section aria-label="Your bill" className="space-y-2 rounded-xl border border-current/20 p-3">
  <h3 ref={heading} tabIndex={-1} className="font-semibold">Your bill</h3>
  {!visibleBill&&!failure&&showReadResult&&<p role="status">No bill is available for this visit.</p>}
  {status?.status==='not_requested'&&<button type="button" disabled={checking||failure!==null}
    className="min-h-11 rounded-lg border border-current/30 px-3 font-semibold disabled:opacity-50" onClick={()=>load.current(true)}>
    {checking&&!failure?'Requesting bill…':'Ask for the bill'}
  </button>}
  {status?.status==='requested'&&<p role="status">Bill requested. Restaurant staff can see your request.</p>}
  {status?.status==='needs_review'&&<p role="status">Staff are checking your bill. Please ask the restaurant for the official receipt.</p>}
  {status?.status==='issued'&&<><p role="status">Your bill is ready. Pay the restaurant as usual.</p>
    {ready(status.bill)?<VisitBillTotals bill={status.bill}/>:<p>Ask staff to check the current bill.</p>}
  </>}
  {status?.status==='paid'&&<><p role="status" className="font-semibold">Payment confirmed by restaurant staff.</p>
   {ready(status)&&<VisitBillTotals bill={status}/>}
   {status.stamp_awarded?<p>A loyalty stamp was awarded for this visit.</p>:
    status.stamp_eligible&&loyaltyAvailable&&<button type="button" className="min-h-11 rounded-lg border border-current/30 px-3 font-semibold"
      onClick={()=>window.dispatchEvent(new CustomEvent('foodlantern:show-visit-stamp',{detail:{code}}))}>Show loyalty QR</button>}
  </>}
  {failure&&<GuestBillRecovery failure={failure} hasBill={visibleBill} checking={checking}
    onRetry={()=>load.current(false,true)} buttonRef={retryButton}/>}
 </section>;
}
