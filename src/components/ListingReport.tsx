import React, { Component, lazy, Suspense, useEffect, useId, useState, type ReactNode } from 'react';
import type { ReportClient } from '../lib/listingReports';

const ReportForm = lazy(() => import('./ListingReportForm').then(module => ({ default: module.ListingReportForm })));

class ReportFormBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <p role="alert" className="text-sm">The report form could not load. Reload this dish to try again.</p>
      : this.props.children;
  }
}

export function ListingReport({ client, code, itemId, signedIn, onSignIn }: {
  client: ReportClient | null; code: string; itemId: string; signedIn: boolean; onSignIn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [openedWhileSignedIn, setOpenedWhileSignedIn] = useState(false);
  const contentId = useId();
  useEffect(() => {
    if (open && signedIn) setOpenedWhileSignedIn(true);
  }, [open, signedIn]);
  return <section aria-label="Report listing">
    <button type="button" aria-expanded={open} aria-controls={contentId}
      className="min-h-11 text-sm underline" onClick={() => setOpen(value => !value)}>
      {open ? 'Close listing report' : 'Report this item'}
    </button>
    <div id={contentId} hidden={!open}>
      {!signedIn && open && <p className="text-sm">Sign in to report this item privately to FoodLantern. <button type="button" className="min-h-11 underline" onClick={onSignIn}>Open customer account</button></p>}
      {signedIn && (open || openedWhileSignedIn) && <ReportFormBoundary key={code + ':' + itemId}>
        <Suspense fallback={<p role="status" className="text-sm">Loading report form…</p>}>
          <ReportForm client={client} code={code} itemId={itemId} />
        </Suspense>
      </ReportFormBoundary>}
    </div>
  </section>;
}
