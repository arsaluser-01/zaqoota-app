import React, { useEffect, useRef, useState } from 'react';
import { MenuFeedbackForm } from '../MenuFeedback';
import { OwnerMessage } from './OwnerMessage';
import {
  feedbackCategories, feedbackRatings, googleReviewUrl, lastFeedbackPage, loadFeedbackReport, loadFeedbackSettings,
  saveFeedbackSettings, updateFeedback, type FeedbackAction, type FeedbackCategory, type FeedbackReport, type FeedbackRow,
} from '../../lib/feedback';

const card = 'min-w-0 rounded-2xl border border-paper-border bg-white p-4 dark:border-night-border dark:bg-night-panel';
const field = 'min-h-11 w-full min-w-0 rounded-xl border border-paper-border bg-transparent px-3 text-sm dark:border-night-border';
const button = 'min-h-11 rounded-xl border border-paper-border px-3 text-sm font-semibold disabled:opacity-50 dark:border-night-border';
const muted = 'text-sm text-ink-muted dark:text-cream-muted';
const categories = Object.keys(feedbackCategories) as FeedbackCategory[];

function SettingsCard({ restaurantId }: { restaurantId: string }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    loadFeedbackSettings(restaurantId).then(settings => {
      if (!current) return;
      setEnabled(settings.enabled);
      setUrl(settings.google_review_url ?? '');
    }).catch(() => { if (current) setError('Feedback settings could not be loaded.'); });
    return () => { current = false; };
  }, [restaurantId, retry]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (enabled === null || saving) return;
    const reviewUrl = googleReviewUrl(url);
    setSaved(false);
    if (url.trim() && !reviewUrl) {
      setError('Enter a direct Google review link from g.page or search.google.com.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await saveFeedbackSettings(restaurantId, enabled, reviewUrl);
      setSaved(true);
    } catch {
      setError('Feedback settings could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return <section className={card + ' space-y-3'}>
    <h3 className="font-bold">Collection settings</h3>
    {enabled === null ? (error ? <button type="button" className={button} onClick={() => { setError(''); setRetry(value => value + 1); }}>
      Retry settings
    </button> : <p role="status">Loading settings…</p>) : <form onSubmit={save} className="space-y-3">
      <fieldset disabled={saving} className="space-y-3">
        <legend className="sr-only">Feedback collection settings</legend>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={enabled} onChange={event => { setEnabled(event.target.checked); setSaved(false); }} />
          Collect private feedback
        </label>
        <label className="block space-y-1 text-sm font-semibold">
          <span>Google review link (optional)</span>
          <input type="url" value={url} maxLength={500} className={field}
            onChange={event => { setUrl(event.target.value); setSaved(false); }} />
        </label>
        <p className={muted}>Google’s optional public review link appears after every successful submission.</p>
        <button type="submit" className={button}>{saving ? 'Saving…' : 'Save settings'}</button>
      </fieldset>
    </form>}
    {error && <div role="alert" className="text-sm text-rose-700 dark:text-rose-300">
      <OwnerMessage message={error} fallback="Feedback settings could not be updated." />
    </div>}
    {saved && <p role="status" className="text-sm">Settings saved.</p>}
    <details className="space-y-3">
      <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">Preview customer form</summary>
      <MenuFeedbackForm key={googleReviewUrl(url) ?? ''} preview onSubmit={async () => ({
        status: 'submitted', google_review_url: googleReviewUrl(url),
      })} />
    </details>
  </section>;
}

export function FeedbackReportCards({ report, rating, onRating }: {
  report: FeedbackReport; rating: number | null; onRating: (rating: number | null) => void;
}) {
  const average = (value: number | null) => value === null ? '—' : value.toFixed(2) + ' / 5';

  return <div className="grid gap-3 sm:grid-cols-2">
    <section className={card + ' space-y-2'}>
      <h3 className="font-bold">Restaurant ratings</h3>
      <p className={muted}>Summary for the selected date range, rating and folder across all result pages.</p>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-2 font-semibold"><dt>Overall average</dt><dd>{average(report.overall)}</dd></div>
        <div className="flex justify-between gap-2"><dt>Total submissions</dt><dd>{report.total.toLocaleString()}</dd></div>
        {categories.map(category => <div key={category} className="flex justify-between gap-2">
          <dt>{feedbackCategories[category]}</dt><dd>{average(report[category])}</dd>
        </div>)}
      </dl>
    </section>
    <section className={card + ' space-y-2'}>
      <h3 className="font-bold">Rating distribution</h3>
      <p className={muted}>{rating === null ? 'Select a rating to narrow the inbox.' : 'Only the selected rating is included. Clear it to compare all ratings.'}</p>
      {rating !== null && <button type="button" className={button} onClick={() => onRating(null)}>Clear rating filter</button>}
      {feedbackRatings.filter(value => rating === null || rating === value).map(value => {
        const count = report.distribution[value - 1];
        return <button type="button" className={button + ' grid w-full grid-cols-[auto_1fr_auto] items-center gap-2 text-start'}
          key={value} aria-pressed={rating === value} aria-label={`Filter ${value}-star feedback: ${count} submissions`}
          onClick={() => onRating(rating === value ? null : value)}>
          <span>{value} ★</span>
          <span aria-hidden="true" className="h-2 w-full overflow-hidden rounded-full bg-paper-border dark:bg-[#384438]">
            <span className="grow-x block h-full bg-[#88621E] dark:bg-brass" style={{ width: `${Math.min(100, (count / Math.max(report.total, 1)) * 100)}%` }} />
          </span>
          <span>{count.toLocaleString()}</span>
        </button>;
      })}
    </section>
  </div>;
}

export function WaiterRatingSummary({report}:{report:FeedbackReport}){
 // Only restaurants that collected these ratings before still see them.
 if(!report.waiter_ratings?.length)return null;
 return <section className={card+' space-y-2'} aria-label="Waiter ratings">
  <h3 className="font-bold">Waiter ratings</h3>
  <p className={muted}>Ratings linked to one verified serving waiter, for the same date range and filters. Private to this restaurant’s owner.</p>
  <ul className="divide-y divide-current/15">
    {report.waiter_ratings.map(row=><li key={row.waiter_key} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
      <span className="font-semibold break-words">{row.display_name}</span>
      <span className="tabular-nums"><strong>{row.average.toFixed(2)} / 5</strong> · {row.rating_count} {row.rating_count===1?'rating':'ratings'}</span>
    </li>)}
  </ul>
 </section>;
}

export function FeedbackRatingDetails({ row }: { row: FeedbackRow }) {
  const selected = categories.filter(category => row[category] !== null);
  if (!selected.length && row.waiter_rating == null) return null;
  return <details>
    <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">View category ratings</summary>
    <dl className="grid gap-2 rounded-lg bg-black/5 p-2 text-sm sm:grid-cols-2 dark:bg-white/5">
      {selected.map(category => <div className="flex justify-between gap-2" key={category}>
        <dt>{feedbackCategories[category]}</dt><dd>{row[category]} / 5</dd>
      </div>)}
      {row.waiter_rating != null && <div className="flex justify-between gap-2">
        <dt>{row.waiter_display_name ? `Waiter service · ${row.waiter_display_name}` : 'Waiter service'}</dt><dd>{row.waiter_rating} / 5</dd>
      </div>}
      </dl>
  </details>;
}

export function OwnerFeedbackSection({ restaurantId }: { restaurantId: string }) {
  const [days, setDays] = useState(30);
  const [rating, setRating] = useState<number | null>(null);
  const ratingFilter = useRef<HTMLSelectElement>(null);
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; report?: FeedbackReport }>();
  const [actionError, setActionError] = useState(false);
  const [working, setWorking] = useState(false);
  const key = [restaurantId, days, rating, archived, page, refresh].join('/');
  const report = loaded?.key === key ? loaded.report : undefined;

  useEffect(() => {
    let current = true;
    loadFeedbackReport(restaurantId, days, rating, archived, page).then(result => {
      if (!current) return;
      // Result counts can shrink while this page is being requested. Recheck the
      // nearest valid page with the same filters rather than showing a false empty inbox.
      const lastPage = lastFeedbackPage(result.total);
      if (lastPage < page) {
        setPage(lastPage);
        return;
      }
      setLoaded({ key, report: result });
    }).catch(() => { if (current) setLoaded({ key }); });
    return () => { current = false; };
  }, [restaurantId, days, rating, archived, page, key]);

  async function change(id: string, action: FeedbackAction) {
    if (working) return;
    setActionError(false);
    setWorking(true);
    try {
      if (!(await updateFeedback(restaurantId, id, action))) throw new Error('Feedback not found');
      if ((action === 'archive' || action === 'restore') && report?.rows.length === 1) {
        setPage(value => Math.max(0, value - 1));
      }
      setRefresh(value => value + 1);
    } catch {
      setActionError(true);
    } finally {
      setWorking(false);
    }
  }

  return <section className="min-w-0 space-y-4" aria-labelledby="feedback-heading">
    <h2 id="feedback-heading" className="font-heading text-2xl font-extrabold">Feedback</h2>
    <SettingsCard restaurantId={restaurantId} />
    <fieldset disabled={working} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      <legend className="sr-only">Filter feedback</legend>
      <label className="space-y-1 text-sm"><span>Date range</span>
        <select value={days} className={field} onChange={event => { setDays(Number(event.target.value)); setPage(0); }}>
          {[7, 30, 90].map(value => <option key={value} value={value}>Last {value} days</option>)}
        </select>
      </label>
      <label className="space-y-1 text-sm"><span>Overall rating</span>
        <select ref={ratingFilter} value={rating ?? ''} className={field} onChange={event => { setRating(Number(event.target.value) || null); setPage(0); }}>
          <option value="">All ratings</option>
          {feedbackRatings.map(value => <option key={value} value={value}>{value} / 5</option>)}
        </select>
      </label>
      <label className="space-y-1 text-sm"><span>Folder</span>
        <select value={archived ? 'archived' : 'inbox'} className={field} onChange={event => {
          setArchived(event.target.value === 'archived'); setPage(0);
        }}>
          <option value="inbox">Inbox</option><option value="archived">Archived</option>
        </select>
      </label>
    </fieldset>
    {actionError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Feedback could not be updated.</p>}
    {report ? <>
      <FeedbackReportCards report={report} rating={rating} onRating={value => { ratingFilter.current?.focus(); setRating(value); setPage(0); }} />
      <WaiterRatingSummary report={report} />
      <section className={card + ' space-y-3'}>
        <h3 className="font-bold">Recent feedback and comments</h3>
        {report.rows.length === 0 && <p className={muted}>No feedback matches these filters.</p>}
        {report.rows.map(row => <article key={row.id} className="min-w-0 space-y-2 border-t border-paper-border pt-3 dark:border-night-border">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <strong>{row.overall} / 5</strong>
            <time dateTime={row.created_at}>{new Date(row.created_at).toLocaleDateString()}</time>
            <span>{row.reviewed_at ? 'Reviewed' : 'Unread'}</span>
            {row.table_label && <span className="break-all">Table {row.table_label}</span>}
          </div>
          {row.comment && <p className="whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{row.comment}</p>}
          <FeedbackRatingDetails row={row} />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={working} className={button} onClick={() => change(row.id, row.reviewed_at ? 'unread' : 'review')}>
              {row.reviewed_at ? 'Mark unread' : 'Mark reviewed'}
            </button>
            <button type="button" disabled={working} className={button} onClick={() => change(row.id, archived ? 'restore' : 'archive')}>
              {archived ? 'Restore' : 'Archive'}
            </button>
          </div>
        </article>)}
        {(page > 0 || lastFeedbackPage(report.total) > 0) && <nav aria-label="Feedback pages" className="flex flex-wrap items-center gap-2">
          <button type="button" className={button} disabled={working || page === 0} onClick={() => setPage(value => value - 1)}>Previous</button>
          <span className={muted}>Page {page + 1}</span>
          <button type="button" className={button} disabled={working || page >= lastFeedbackPage(report.total)} onClick={() => setPage(value => value + 1)}>Next</button>
        </nav>}
      </section>
    </> : loaded?.key === key ? <div role="alert" className={card + ' space-y-2'}>
      <p>Feedback could not be loaded.</p>
      <button type="button" className={button} onClick={() => setRefresh(value => value + 1)}>Try again</button>
    </div> : <p role="status">Loading feedback…</p>}
  </section>;
}
