import { RefreshCw, WifiOff } from 'lucide-react';
import { DaavaroLogo } from '../DaavaroLogo';

/** Shown when the owner's restaurants could not be read. It must not suggest that none exist. */
export function OwnerLoadError({ onRetry, onLogout }: { onRetry: () => void; onLogout: () => void }) {
  return (
    <main className="min-h-screen bg-paper-base dark:bg-night-base text-ink dark:text-cream flex flex-col items-center justify-center p-6 text-center">
      <DaavaroLogo className="h-9" />
      <WifiOff className="mt-8 size-8 text-brass-deep dark:text-brass" aria-hidden="true" />
      <div role="alert">
        <h1 className="mt-3 text-2xl font-extrabold font-heading">Could not load your restaurants</h1>
        <p className="mt-2 max-w-sm text-sm text-ink-muted dark:text-cream-muted">Your restaurants and menus have not been changed. Check your connection and try again.</p>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={onRetry} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-olive-deep px-6 text-sm font-bold text-paper-base dark:bg-brass dark:text-night-base focus-visible:outline-2 focus-visible:outline-offset-2">
          <RefreshCw className="size-4" aria-hidden="true" /> Try again
        </button>
        <button type="button" onClick={onLogout} className="min-h-12 px-4 text-sm font-semibold underline underline-offset-4">Sign out</button>
      </div>
    </main>
  );
}
