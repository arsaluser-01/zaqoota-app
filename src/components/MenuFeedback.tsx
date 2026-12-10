import { withTableConnectionDeadline } from '../lib/tableConnectionDeadline';
import { getExistingTableOrderAccessToken } from '../lib/tableOrderAccess';
import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Star } from 'lucide-react';
import {
  feedbackCategories, feedbackRatings, getFeedbackVisit, googleReviewUrl, isFeedbackAvailable, submitFeedback,
  getVerifiedFeedbackContext, submitVerifiedFeedback,
  type FeedbackCategory, type FeedbackRating, type FeedbackRatings, type VerifiedFeedbackContext, type VerifiedFeedbackResult,
} from '../lib/feedback';

const emptyRatings: FeedbackRatings = { overall: null, food: null, service: null, cleanliness: null, value: null };
const submitClass = 'min-h-11 rounded-xl bg-[#283618] px-4 py-2 text-sm font-bold text-white dark:bg-[#C5A059] dark:text-[#131714] disabled:opacity-50';

function StarRating({ label, value, required, onChange }: {
  label: string; value: FeedbackRating | null; required?: boolean; onChange: (value: FeedbackRating | null) => void;
}) {
  return <fieldset className="min-w-0">
    <legend className="text-sm font-semibold">{label}{required ? ' (required)' : ''}</legend>
    <div className="flex flex-wrap">
      {feedbackRatings.map(rating => <button
        key={rating} type="button" aria-label={label + ': ' + rating + ' out of 5 stars'}
        aria-pressed={value === rating} onClick={() => onChange(!required && value === rating ? null : rating)}
        className="grid min-h-11 min-w-11 place-content-center rounded-xl focus-visible:outline-2 focus-visible:outline-[#C5A059]"
      >
        <Star aria-hidden="true" className={'h-6 w-6 ' + (value && rating <= value
          ? 'fill-[#C5A059] text-[#88621E] dark:text-[#EADCB9]'
          : 'text-[#636D64] dark:text-[#9BA69C]')} />
      </button>)}
    </div>
  </fieldset>;
}

export function GoogleReviewInvitation({ url }: { url?: string | null }) {
  const link = googleReviewUrl(url);
  return link && <p className="mt-2 text-sm">
    <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">
      Leave a public review on Google (optional)
    </a>
  </p>;
}

type SubmissionResult = VerifiedFeedbackResult;

export function MenuFeedbackForm({ onSubmit, preview = false, canRateWaiter = false, checking = false }: {
  onSubmit: (ratings: FeedbackRatings, comment: string, waiter: FeedbackRating | null) => Promise<SubmissionResult>;
  preview?: boolean; canRateWaiter?: boolean; checking?: boolean;
}) {
  const [ratings, setRatings] = useState(emptyRatings);
  const [waiterRating, setWaiterRating] = useState<FeedbackRating|null>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SubmissionResult>();
  const confirmation = useRef<HTMLDivElement>(null);
  const submission = useRef<AbortController|null>(null);
  useEffect(()=>()=>submission.current?.abort(),[]);

  useEffect(() => {
    if (result?.status === 'submitted' || result?.status === 'already_sent') confirmation.current?.focus();
  }, [result]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ratings.overall || busy || checking) return;
    setError('');
    setBusy(true);
    const control=new AbortController();
    submission.current=control;
    try {
      const response = await withTableConnectionDeadline(
        ()=>onSubmit(ratings, comment, canRateWaiter ? waiterRating : null),control.signal,12000);
      if(control.signal.aborted)return;
      if (response.status === 'submitted' || response.status === 'already_sent') setResult(response);
      else setError(response.status === 'disabled'
        ? 'This restaurant is no longer collecting feedback.'
        : response.status === 'visit_unavailable' ? 'This visit is no longer available for feedback.'
        : response.status === 'waiter_unavailable' ? 'We could not confirm the waiter for this visit. Try sending feedback without a waiter rating.'
        : 'Feedback was recently submitted or the restaurant is busy. Please try again later.');
    } catch {
      if(!control.signal.aborted)setError('Couldn’t confirm that your feedback was sent. Try again; it won’t be submitted twice.');
    } finally {
      if(!control.signal.aborted)setBusy(false);
      if(submission.current===control)submission.current=null;
    }
  }

  if (result?.status === 'submitted' || result?.status === 'already_sent') return <div ref={confirmation} tabIndex={-1} role="status">
    <p className="font-semibold">{preview ? 'Preview complete. No feedback was saved.' : result.status==='already_sent' ? 'Feedback for this visit was already sent.' : 'Thanks for sharing your feedback.'}</p>
    <GoogleReviewInvitation url={result.google_review_url} />
  </div>;

  return <form onSubmit={submit} className="space-y-3 text-start">
    <p className="text-sm">Send private, anonymous feedback to the restaurant.</p>
    <fieldset disabled={busy} className="min-w-0 space-y-3">
      <legend className="sr-only">Rate your visit</legend>
      <StarRating label="Overall experience" value={ratings.overall} required
        onChange={overall => setRatings(previous => ({ ...previous, overall }))} />
      <details className="space-y-3">
        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">Add detailed ratings (optional)</summary>
        {(Object.keys(feedbackCategories) as FeedbackCategory[]).map(category => <StarRating key={category}
          label={feedbackCategories[category]} value={ratings[category]}
          onChange={value => setRatings(previous => ({ ...previous, [category]: value }))} />)}
      </details>
      {canRateWaiter && <div className="rounded-xl border border-current/20 p-3">
        <StarRating label="Waiter service (optional)" value={waiterRating} onChange={setWaiterRating} />
        <p className="mt-1 text-xs">This rating goes privately to the restaurant.</p>
      </div>}
      <label className="block space-y-1 text-sm font-semibold">
        <span>Comment (optional)</span>
        <textarea rows={3} maxLength={1000} value={comment} onChange={event => setComment(event.target.value)}
          className="block w-full rounded-xl border border-[#E6E2D8] bg-transparent p-3 text-base font-normal dark:border-[#2F3B32]" />
      </label>
    </fieldset>
    {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    <button type="submit" disabled={!ratings.overall || busy || checking} className={submitClass}>
      {busy ? 'Sending…' : checking ? 'Checking your visit…' : preview ? 'Preview confirmation' : 'Send feedback'}
    </button>
  </form>;
}

// The order notice and the footer share one availability result per rendered menu.
export function useMenuFeedbackAvailability(code: string | null) {
  const [availability, setAvailability] = useState<{ code: string; enabled: boolean } | null>(null);
  useEffect(() => {
    setAvailability(null);
    if (!code || code.toLowerCase() === 'demo') return;
    let current = true;
    const control=new AbortController();
    let state: 'idle' | 'pending' | 'settled' = 'idle';
    const refresh = () => {
      if (!current || state !== 'idle') return;
      state = 'pending';
      void withTableConnectionDeadline(signal=>isFeedbackAvailable(code,signal),control.signal).then(enabled => {
        if (!current) return;
        state = 'settled';
        setAvailability({ code, enabled: enabled === true });
      }).catch(() => {
        // An interrupted probe is not a claim that the restaurant disabled feedback.
        if (current) state = 'idle';
      });
    };
    const whenVisible = () => { if (!document.hidden) refresh(); };
    refresh();
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', whenVisible);
    return () => {
      current = false;control.abort();
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', whenVisible);
    };
  }, [code]);
  return availability !== null && availability.code === code && availability.enabled;
}

export function MenuFeedback({ code, table, available }: { code: string; table: string | null; available: boolean }) {
  const [open, setOpen] = useState(false);
  const [probe, setProbe] = useState(0);
  const [context, setContext] = useState<{scope:string;value:VerifiedFeedbackContext}|null>(null);
  const [checking, setChecking] = useState(false);
  const [visitCheckError, setVisitCheckError] = useState(false);
  const visit = useRef('');
  const request = useRef({key:'',id:''});
  const orderToken = table ? getExistingTableOrderAccessToken(code,table) : null;
  const scope=JSON.stringify([code,table,orderToken]);

  useEffect(() => {
    if (!available) return;
    const show=()=>{setOpen(true);setProbe(n=>n+1);};
    const onHash=()=>{if(location.hash==='#restaurant-feedback')show();};
    window.addEventListener('foodlantern:open-visit-feedback',show);
    window.addEventListener('hashchange',onHash);
    onHash();
    return () => {
      window.removeEventListener('foodlantern:open-visit-feedback',show);
      window.removeEventListener('hashchange',onHash);
    };
  },[available,code,table]);

  useEffect(() => {
    let live=true;
    if (!open || !table || !available || !orderToken) return;
    const control=new AbortController();
    setChecking(true);setVisitCheckError(false);
    void withTableConnectionDeadline(signal=>getVerifiedFeedbackContext(code,table,orderToken,signal),control.signal).then(next=>{
      if(live)setContext({scope,value:next});
    }).catch(()=>{if(live)setVisitCheckError(true);}).finally(()=>{if(live)setChecking(false);});
    return()=>{live=false;control.abort();};
  },[code,table,orderToken,open,available,probe,scope]);

  if (!available) return null;
  const verified=context?.scope===scope&&context.value.status==='ready'?context.value:null;
  const formKey=verified?`visit:${verified.visit_key}`:`menu:${code}:${table}`;

  return <section id="restaurant-feedback" tabIndex={-1} className="mx-auto mt-3 max-w-md scroll-mt-32 rounded-2xl border border-[#E6E2D8] p-3 text-start dark:border-[#2F3B32]">
    <button type="button" aria-expanded={open} onClick={() => { if(open)setChecking(false);setOpen(value => !value); }}
      className="flex min-h-11 w-full items-center gap-2 px-1 font-semibold focus-visible:outline-2 focus-visible:outline-[#C5A059]">
      <MessageSquare aria-hidden="true" className="h-4 w-4" />
      <span>{open ? 'Hide feedback form' : 'Leave feedback'}</span>
    </button>
    <div hidden={!open} className="pt-2">
      {visitCheckError && <p role="status" className="text-sm">Couldn’t verify your order for waiter feedback. <button type="button" className="underline" onClick={()=>setProbe(n=>n+1)}>Check again</button></p>}
      {verified?.already_sent
        ? <p role="status">Feedback for this visit was already sent.</p>
        : <MenuFeedbackForm key={formKey} canRateWaiter={verified?.waiter_rating_available===true&&!visitCheckError}
          checking={checking&&!!table&&!!orderToken}
          onSubmit={(ratings, comment, waiter) => {
            if (request.current.key!==formKey) request.current={key:formKey,id:crypto.randomUUID()};
            if (verified && table && orderToken)
              return submitVerifiedFeedback(code,table,orderToken,request.current.id,ratings,comment,waiter);
            visit.current ||= getFeedbackVisit(code);
            return submitFeedback(code, table, request.current.id, visit.current, ratings, comment);
          }} />}
    </div>
  </section>;
}
