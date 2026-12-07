import React, { Component, lazy, Suspense, useLayoutEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import type { DishDetails } from './DishDetails';

const LazyDishDetails = lazy(() => import('./DishDetails').then(module => ({ default: module.DishDetails })));

export function DishDetailsLoadState({ failed, onClose, onReload = () => window.location.reload() }: {
  failed: boolean;
  onClose: () => void;
  onReload?: () => void;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = close.current;
    const dialog = button?.closest('dialog');
    if (dialog?.open && !dialog.contains(dialog.ownerDocument.activeElement)) button?.focus({ preventScroll: true });
  }, []);
  return <div className="space-y-3 p-5 sm:p-6">
    <h2 id="dish-details-title" className="text-lg font-bold">{failed ? 'Dish details could not load' : 'Dish details'}</h2>
    <p role={failed ? 'alert' : 'status'} className="text-sm">{failed
      ? 'Reload this page to try again, or return to the menu.'
      : 'Loading dish details…'}</p>
    <div className="flex flex-wrap gap-2">
      <button ref={close} type="button" data-dialog-close onClick={onClose} className="min-h-11 rounded-xl border border-current/25 px-3 text-sm font-semibold">Back to menu</button>
      {failed && <button type="button" onClick={onReload} className="min-h-11 rounded-xl border border-current/25 px-3 text-sm font-semibold">Reload page</button>}
    </div>
  </div>;
}

class DishDetailsErrorBoundary extends Component<{ children: ReactNode; onClose: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <DishDetailsLoadState failed onClose={this.props.onClose} /> : this.props.children;
  }
}

function DishDetailsContent(props: ComponentProps<typeof DishDetails>) {
  const marker = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const dialog = marker.current?.closest('dialog');
    // If loading had focus, its button has just unmounted. Do not steal focus
    // from a control already focused in the fully loaded dish dialog.
    if (dialog?.open && !dialog.contains(dialog.ownerDocument.activeElement)) {
      dialog.querySelector<HTMLElement>('[data-dialog-close]')?.focus({ preventScroll: true });
    }
  }, []);
  return <><span ref={marker} hidden aria-hidden="true" /><LazyDishDetails {...props} /></>;
}

/** Keep the native dialog and its close controls available through the chunk request. */
export function DishDetailsLoader(props: ComponentProps<typeof DishDetails>) {
  return <DishDetailsErrorBoundary onClose={props.onClose}>
    <Suspense fallback={<DishDetailsLoadState failed={false} onClose={props.onClose} />}>
      <DishDetailsContent {...props} />
    </Suspense>
  </DishDetailsErrorBoundary>;
}
