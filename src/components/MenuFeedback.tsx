import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Star } from 'lucide-react';
import {
  feedbackCategories, feedbackRatings, getFeedbackVisit, googleReviewUrl, isFeedbackAvailable, submitFeedback,
  type FeedbackCategory, type FeedbackRating, type FeedbackRatings,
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

type SubmissionResult = Awaited<ReturnType<typeof submitFeedback>>;

export function MenuFeedbackForm({ onSubmit, preview = false }: {
  onSubmit: (ratings: FeedbackRatings, comment: string) => Promise<SubmissionResult>; preview?: boolean;
}) {
  const [ratings, setRatings] = useState(emptyRatings);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SubmissionResult>();
  const confirmation = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result?.status === 'submitted') confirmation.current?.focus();
  }, [result]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ratings.overall || busy) return;
    setError('');
    setBusy(true);
    try {
      const response = await onSubmit(ratings, comment);
      if (response.status === 'submitted') setResult(response);
      else setError(response.status === 'disabled'
        ? 'This restaurant is no longer collecting feedback.'
        : 'Feedback was recently submitted or the restaurant is busy. Please try again later.');
    } catch {
      setError('Your feedback could not be sent. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (result?.status === 'submitted') return <div ref={confirmation} tabIndex={-1} role="status">
    <p className="font-semibold">{preview ? 'Preview complete. No feedback was saved.' : 'Thanks for sharing your feedback.'}</p>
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
      <label className="block space-y-1 text-sm font-semibold">
        <span>Comment (optional)</span>
        <textarea rows={3} maxLength={1000} value={comment} onChange={event => setComment(event.target.value)}
          className="block w-full rounded-xl border border-[#E6E2D8] bg-transparent p-3 text-base font-normal dark:border-[#2F3B32]" />
      </label>
    </fieldset>
    {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    <button type="submit" disabled={!ratings.overall || busy} className={submitClass}>
      {busy ? 'Sending…' : preview ? 'Preview confirmation' : 'Send feedback'}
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
    let state: 'idle' | 'pending' | 'settled' = 'idle';
    const refresh = () => {
      if (!current || state !== 'idle') return;
      state = 'pending';
      void isFeedbackAvailable(code).then(enabled => {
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
      current = false;
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', whenVisible);
    };
  }, [code]);
  return availability !== null && availability.code === code && availability.enabled;
}

export function MenuFeedback({ code, table, available }: { code: string; table: string | null; available: boolean }) {
  const [open, setOpen] = useState(false);
  const visit = useRef('');
  const request = useRef('');

  if (!available) return null;

  return <section id="restaurant-feedback" tabIndex={-1} className="mx-auto mt-3 max-w-md scroll-mt-32 rounded-2xl border border-[#E6E2D8] p-3 text-start dark:border-[#2F3B32]">
    <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}
      className="flex min-h-11 w-full items-center gap-2 px-1 font-semibold focus-visible:outline-2 focus-visible:outline-[#C5A059]">
      <MessageSquare aria-hidden="true" className="h-4 w-4" />
      <span>{open ? 'Hide feedback form' : 'Leave feedback'}</span>
    </button>
    <div hidden={!open} className="pt-2">
      <MenuFeedbackForm onSubmit={(ratings, comment) => {
        visit.current ||= getFeedbackVisit(code);
        request.current ||= crypto.randomUUID();
        return submitFeedback(code, table, request.current, visit.current, ratings, comment);
      }} />
    </div>
  </section>;
}
