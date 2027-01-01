import { ImageOff } from 'lucide-react';

export type DishGalleryStatus = 'loading' | 'ready' | 'error';

export function DishGalleryEmpty({ status, onRetry }: { status: DishGalleryStatus; onRetry: () => void }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-paper-subtle p-6 text-center text-ink-muted dark:bg-night-subtle dark:text-cream-muted">
      <ImageOff aria-hidden="true" className="mb-2 h-12 w-12 stroke-[1.5] text-ink-muted/60 dark:text-cream-muted/60" />
      {status === 'loading' ? <p role="status" className="text-sm font-medium">Loading photos…</p>
        : status === 'error' ? <>
            <p role="status" className="text-sm font-medium">Could not load photos.</p>
            <button type="button" onClick={onRetry}
              className="mt-2 min-h-[44px] rounded-xl border border-current/30 px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
              Retry photos
            </button>
          </>
        : <p className="text-sm font-medium">No photo available</p>}
    </div>
  );
}
