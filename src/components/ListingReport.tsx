import React, { useRef, useState } from 'react';
import { isListingReportCategory, listingReportCategories, sendListingReport, type ListingReportCategory, type ListingReportStatus, type ReportClient } from '../lib/listingReports';

const outcome = {
  received:'Report sent privately to FoodLantern for review.',
  already_reported:'You already reported this listing in the last 24 hours.',
  limited:'You’ve reached today’s report limit. Try again later.',
  unavailable:'This listing is no longer available to report.',
};
export function ListingReport({client, code, itemId, signedIn, onSignIn}: {
  client: ReportClient | null; code: string; itemId: string; signedIn: boolean; onSignIn: () => void;
}) {
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [category,setCategory]=useState<ListingReportCategory | ''>('');
  const [result,setResult]=useState<ListingReportStatus | 'error' | null>(null);
  const pending=useRef<{category:ListingReportCategory;id:string} | null>(null);
  const submitting=useRef(false);
  const submit=async (e: React.FormEvent)=>{
    e.preventDefault();
    if (!client || !signedIn || !category || submitting.current) return;
    submitting.current=true;
    setBusy(true);setResult(null);
    try {
      if (!pending.current || pending.current.category!==category) pending.current={id:crypto.randomUUID(),category};
      setResult(await sendListingReport(client,code,itemId,pending.current.id,category));
    } catch {setResult('error');}
    finally {submitting.current=false;setBusy(false);}
  };
  return <section aria-label="Report listing">
    <button type="button" aria-expanded={open} className="min-h-11 text-sm underline" onClick={()=>setOpen(!open)}>{open ? 'Close listing report' : 'Report this item'}</button>
    {open && (!signedIn ? <p className="text-sm">Sign in to report this item privately to FoodLantern. <button type="button" className="min-h-11 underline" onClick={onSignIn}>Open customer account</button></p> :
      result && result!=='error' ? <p role="status" className="text-sm">{outcome[result]}</p> :
      <form className="space-y-2 text-sm" onSubmit={submit}>
        <p>Send a private report to FoodLantern for human review. This won’t automatically hide the item.</p>
        <label className="block">Reason for reporting
          <select className="mt-1 block min-h-11 rounded border border-[#C5A059] bg-transparent px-2" required disabled={busy} value={category} onChange={e=>{const v=e.target.value;setCategory(isListingReportCategory(v)?v:'');}}>
            <option value="">Choose a reason</option>
            {Object.entries(listingReportCategories).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {result==='error' && <p role="alert">Couldn’t confirm the report. You can retry without creating a duplicate.</p>}
        <button type="submit" className="min-h-11 underline disabled:opacity-50" disabled={!client||busy||!category}>{busy?'Sending report…':result==='error'?'Retry report':'Send report'}</button>
      </form>
    )}
  </section>;
}
