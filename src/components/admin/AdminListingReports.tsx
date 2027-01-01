import { useEffect, useRef, useState } from 'react';
import AdminListingHold from './AdminListingHold';
import { listingReportCategories, readListingReportPage, type ListingReportPage, type ReportClient } from '../../lib/listingReports';
import { pakistanDateTime } from '../../lib/pakistanTime';

export default function AdminListingReports({restaurant,client,onAccessLost}: {restaurant:string;client:ReportClient|null;onAccessLost:()=>void}) {
  const [notice,setNotice]=useState('');
  const [open,setOpen]=useState(false),[offset,setOffset]=useState(0),[attempt,setAttempt]=useState(0);
  const [hasPager,setHasPager]=useState(false);
  const [retrying,setRetrying]=useState(false);
  const retryButton=useRef<HTMLButtonElement>(null);
  const disclosure=useRef<HTMLButtonElement>(null);
  const [state,setState]=useState<{kind:'loading'|'error'}|{kind:'ready';page:ListingReportPage}>({kind:'loading'});
  const load=(page:number)=>{setState({kind:'loading'});setOffset(page);setAttempt(n=>n+1);};
  useEffect(()=>{
    if(!open)return;
    if(!client){setState({kind:'error'});return;}
    let current=true;
    void readListingReportPage(client,restaurant,offset).then(page=>{
      if(!current)return;
      if(offset&&offset>=page.total){setOffset(page.total?Math.floor((page.total-1)/25)*25:0);return;}
      if(page.total>25)setHasPager(true);
      // Only restore focus if it is still on the Retry action about to disappear.
      if(retryButton.current===document.activeElement)disclosure.current?.focus();
      setRetrying(false);
      setState({kind:'ready',page});
    },error=>{
      if(!current)return;
      setState({kind:'error'});
      if(error?.code==='42501')onAccessLost();
    });
    return ()=>{current=false;};
  },[open,offset,attempt,client,restaurant,onAccessLost]);
  const previousAvailable=state.kind==='ready'&&offset>0;
  const nextAvailable=state.kind==='ready'&&offset+25<state.page.total&&offset<100000;
  const pageStatus=state.kind==='ready'
    ? (state.page.total?`Showing ${offset+1}–${offset+state.page.rows.length} of ${state.page.total} reports.`:
      'No listing reports for this restaurant.')
    : state.kind==='loading'?'Loading listing reports…':'Couldn’t load listing reports.';
  return <section className="rounded-2xl border border-paper-border bg-white p-5 dark:border-night-border dark:bg-night-panel" aria-labelledby="listing-report-inbox">
    <h3 id="listing-report-inbox" className="font-bold">Listing report inbox</h3>
    <p className="mt-1 text-sm">Private reports from signed-in customers. A report is not a finding and never hides a listing.</p>
    <button type="button" ref={disclosure} className="min-h-11 underline" aria-expanded={open} onClick={()=>{setRetrying(false);setState({kind:'loading'});setOpen(!open);}}>{open?'Close listing reports':'Open listing reports'}</button>
    {open && notice && <p role="status">{notice}</p>}
    {open && <p className="text-sm" role="status">{pageStatus}</p>}
    {open && (state.kind==='error' || retrying) && <button type="button" ref={retryButton}
      className="min-h-11 underline aria-disabled:opacity-50" aria-disabled={state.kind!=='error'}
      onClick={()=>{if(state.kind==='error'){setRetrying(true);load(offset);}}}>Retry listing reports</button>}
    {open && state.kind==='ready' && (
      <ul className="divide-y divide-brass/20">
        {state.page.rows.map(report=><li key={report.id} className="py-3 break-words text-sm">
          <p className="font-semibold">{report.item_name || 'Unnamed listing'} · {listingReportCategories[report.category]}</p>
          {report.item_description&&<p>{report.item_description}</p>}
          <p className="opacity-80">{pakistanDateTime(report.created_at)} PKT · Report {report.id.slice(0,8)}</p>
          <AdminListingHold restaurant={restaurant} report={report} client={client}
            onAccessLost={onAccessLost} onRefresh={message=>{setNotice(message);load(offset);}}/>
        </li>)}
      </ul>
    )}
    {/* Keep pagination controls mounted while a page is replaced so keyboard focus is not lost. */}
    {open && hasPager && <nav className="flex gap-4" aria-label="Listing report pages">
      <button type="button" className="min-h-11 underline aria-disabled:opacity-50" aria-disabled={!previousAvailable}
        onClick={()=>{if(previousAvailable)load(offset-25);}}>Previous report page</button>
      <button type="button" className="min-h-11 underline aria-disabled:opacity-50" aria-disabled={!nextAvailable}
        onClick={()=>{if(nextAvailable)load(offset+25);}}>Next report page</button>
    </nav>}
  </section>;
}
