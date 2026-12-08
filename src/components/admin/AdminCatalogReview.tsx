import React, { useEffect, useId, useRef, useState } from 'react';
import { catalogPageSize, readCatalogReview, type CatalogReport } from '../../lib/adminCatalogReview';

type Props = { restaurant: string; client: Parameters<typeof readCatalogReview>[0] | null; onAccessLost: () => void };
type View = { kind: 'loading' | 'error' } | { kind: 'ready'; report: CatalogReport };
const arLabel = { off:'AR off', unlinked:'AR on without an approved model', approved:'Approved AR model linked' };

export default function AdminCatalogReview({restaurant, client, onAccessLost}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [request, setRequest] = useState(0);
  const [view, setView] = useState<View>({kind:'loading'});
  const searchField = useRef<HTMLInputElement>(null);
  const resultsRegion = useRef<HTMLDivElement>(null);
  const searchContextId = useId();
  const unapplied = draft.trim() !== search;
  useEffect(() => {
    if (!open) return;
    if (!client) { setView({kind:'error'}); return; }
    let current = true;
    void readCatalogReview(client,restaurant,search,offset).then(report => {
      if (!current) return;
      if (report.published && offset && offset >= report.total) {
        setOffset(report.total === 0 ? 0 : Math.floor((report.total - 1) / catalogPageSize) * catalogPageSize);
        return;
      }
      setView({kind:'ready',report});
    }, error => {
      if (!current) return;
      setView({kind:'error'});
      if (error?.code === '42501') onAccessLost();
    });
    return () => { current = false; };
  }, [open, client, restaurant, search, offset, request, onAccessLost]);

  const load = (next: number, retiringControl?: HTMLButtonElement) => {
    if (retiringControl && retiringControl.ownerDocument.activeElement === retiringControl) {
      resultsRegion.current?.focus({ preventScroll: true });
    }
    setView({kind:'loading'});
    setOffset(next);
    setRequest(value => value + 1);
  };
  return (
    <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 dark:border-[#2F3B32] dark:bg-[#1A201B]" aria-labelledby="admin-catalog-review">
      <h3 id="admin-catalog-review" className="font-bold">Catalog Review</h3>
      <p className="mt-1 text-sm opacity-80">Review listings set to available on the published menu. This view does not change dishes or access.</p>
      <button type="button" className="min-h-11 underline" aria-expanded={open} aria-controls="catalog-review-results" onClick={() => {
        setView({kind:'loading'});
        setOpen(value => !value);
      }}>{open ? 'Close catalog review' : 'Open catalog review'}</button>
      <div id="catalog-review-results" hidden={!open}>
        <form className="mt-1 flex flex-wrap items-end gap-2" onSubmit={e => {
          e.preventDefault();
          setSearch(draft.trim());
          load(0);
        }}>
          <label className="text-sm">
            Search dish name or description
            <input ref={searchField} value={draft} maxLength={100} aria-describedby={`${searchContextId}-applied${unapplied ? ` ${searchContextId}-draft` : ''}`} onChange={e => setDraft(e.target.value)} className="mt-1 block min-h-11 w-full rounded border border-[#C5A059] bg-transparent px-2" />
          </label>
          <button type="submit" className="min-h-11 px-2 underline">Search catalog</button>
          {search && <button type="button" className="min-h-11 px-2 underline" onClick={() => {
            searchField.current?.focus();
            setDraft(''); setSearch(''); load(0);
          }}>Clear catalog search</button>}
        </form>
        <p id={`${searchContextId}-applied`} className="mt-2 text-sm">Applied search: {search ? <bdi>{search}</bdi> : 'none'}</p>
        {unapplied && <p id={`${searchContextId}-draft`} className="text-sm">Your edit is not applied. Choose Search catalog to update the results.</p>}
        <div ref={resultsRegion} role="region" aria-label="Catalog results" tabIndex={-1}
          className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9E7B35]">
          {view.kind === 'loading' && <p className="mt-3 text-sm" role="status">Loading published catalog…</p>}
          {view.kind === 'error' && <>
            <p role="status" className="mt-3 text-sm">Couldn’t load Catalog Review. Other restaurant details are still available.</p>
            <button type="button" className="min-h-11 underline" onClick={e => load(offset, e.currentTarget)}>Retry catalog</button>
          </>}
          {view.kind === 'ready' && (view.report.published ? (
            <>
              <p role="status" className="mt-3 text-sm">
                {view.report.total ? `Showing ${offset + 1}–${offset + view.report.rows.length} of ${view.report.total} listings.` :
                  search ? 'No published listings match that search.' : 'No available dishes on this published menu.'}
              </p>
              <ul className="mt-2 divide-y divide-[#C5A059]/20">
                {view.report.rows.map(item => (
                  <li key={item.id} className="break-words py-3 text-sm">
                    <h4 className="font-bold">{item.name}</h4>
                    {item.name_ur && <p dir="rtl" lang="ur" className="text-start">{item.name_ur}</p>}
                    {item.description && <p className="mt-1">{item.description}</p>}
                    {item.description_ur && <p dir="rtl" lang="ur" className="mt-1 text-start">{item.description_ur}</p>}
                    <p className="mt-1 opacity-80">{view.report.currency} {item.price.toFixed(2)} · {item.has_poster ? 'Poster configured' : 'No poster'} · {item.photo_count} gallery {item.photo_count === 1 ? 'photo' : 'photos'} · {arLabel[item.ar]}</p>
                    <a className="inline-flex min-h-11 items-center underline" target="_blank" rel="noopener noreferrer"
                      href={`/m/${encodeURIComponent(view.report.public_code)}/item/${encodeURIComponent(item.id)}`}>Open public listing (new tab)</a>
                  </li>
                ))}
              </ul>
              {view.report.total > catalogPageSize && (
                <div className="mt-2 flex gap-4" aria-label="Catalog pages">
                  <button type="button" className="min-h-11 underline disabled:no-underline disabled:opacity-50" disabled={!offset} onClick={e => load(offset - catalogPageSize, e.currentTarget)}>Previous catalog page</button>
                  <button type="button" className="min-h-11 underline disabled:no-underline disabled:opacity-50" disabled={offset + catalogPageSize >= view.report.total || offset >= 100000} onClick={e => load(offset + catalogPageSize, e.currentTarget)}>Next catalog page</button>
                </div>
              )}
              <p className="mt-2 text-xs opacity-80">Photos and model status describe linked media only. Open the public listing to check what a diner can actually view.</p>
            </>
          ) : <p role="status" className="mt-3 text-sm">This menu is not published. No draft content is shown here.</p>)}
        </div>
      </div>
    </section>
  );
}
