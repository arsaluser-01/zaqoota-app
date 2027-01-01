import React, { useRef, useState } from 'react';
import { writeListingHold, type ListingHoldAction, type Report, type ReportClient } from '../../lib/listingReports';
import { pakistanDateTime } from '../../lib/pakistanTime';

export default function AdminListingHold({ restaurant, report, client, onRefresh, onAccessLost }: {
  restaurant:string;
  report:Report;
  client:ReportClient|null;
  onRefresh:(notice:string)=>void;
  onAccessLost:()=>void;
}) {
  const [editing,setEditing]=useState(false);
  const [reason,setReason]=useState('');
  const [state,setState]=useState<'ready'|'sending'|'unconfirmed'>('ready');
  const pending = useRef<{id:string;reason:string}|null>(null);
  const busy = useRef(false);
  const latest=report.decisions?.[0];
  const held=latest?.action==='hold';
  const action:ListingHoldAction=held?'lift':'hold';
  const actionLabel=held?'Lift hold':'Place listing on hold';
  const submit=async (event:React.FormEvent)=>{
    event.preventDefault();
    if (!client || busy.current || !report.listing_exists || reason.trim().length<8 || reason.trim().length>500) return;
    busy.current=true;
    setState('sending');
    try {
      pending.current ??= {id:crypto.randomUUID(),reason:reason.trim()};
      const result=await writeListingHold(client,restaurant,report,pending.current.id,action,pending.current.reason);
      onRefresh(result==='recorded' ? (held?'Hold lifted. This did not republish the listing.':'The hold was recorded. The listing cannot be republished while it is on hold.') :
        result==='changed'?'Another decision is already on record. Review the current status before acting.':'This listing is no longer available for this action.');
    } catch (error) {
      if (typeof error==='object' && error!==null && 'code' in error && error.code==='42501') onAccessLost();
      setState('unconfirmed');
    } finally {
      busy.current=false;
    }
  };

  if (report.listing_exists===undefined) return null;
  return <div className="mt-2">
    <p>{held?'On platform hold':latest?'Hold lifted':report.listing_exists?'No platform hold':'Listing no longer exists'}{held&&!report.listing_exists?' · Listing removed':''}</p>
    {!!report.decisions?.length&&<details className="mt-1">
      <summary className="cursor-pointer">Recent moderation decisions</summary>
      <ul className="pl-3">
        {report.decisions.map(d=><li key={d.version} className="py-1">{d.action==='hold'?'Hold placed':'Hold lifted'} · {pakistanDateTime(d.created_at)} PKT: {d.reason}</li>)}
      </ul>
    </details>}
    {report.listing_exists && client && !editing && <button type="button" className="min-h-11 underline" onClick={()=>setEditing(true)}>{actionLabel}</button>}
    {editing && <form onSubmit={event=>void submit(event)} className="mt-2 rounded-xl border border-brass/40 p-3">
      <p>{held?'Lifting the hold lets the restaurant republish this item. It does not republish it automatically.':'This hides only this listing from diners and stops new orders for it. Existing orders are not changed.'}</p>
      <label className="mt-2 block">Decision reason (8–500 characters)
        <textarea className="block w-full rounded border bg-transparent p-2" required minLength={8} maxLength={500} value={reason} disabled={state!=='ready'} onChange={event=>setReason(event.target.value)}/>
      </label>
      <p className="mt-1 opacity-80">Keep the reason factual. Don’t include private customer details.</p>
      {state==='unconfirmed'&&<p role="status">The result wasn’t confirmed. Retry the same decision or refresh its status.</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="min-h-11 font-semibold underline disabled:opacity-50" disabled={state==='sending'||reason.trim().length<8}>
          {state==='sending'?'Saving decision…':state==='unconfirmed'?'Retry same decision':`Confirm: ${actionLabel.toLowerCase()}`}
        </button>
        {state!=='sending'&&<button type="button" className="min-h-11 underline" onClick={()=>{
          if(state==='unconfirmed'){onRefresh('Check the latest decision before taking any further action.');return;}
          setEditing(false);setReason('');
        }}>{state==='unconfirmed'?'Refresh listing status':'Cancel'}</button>}
      </div>
    </form>}
  </div>;
}
