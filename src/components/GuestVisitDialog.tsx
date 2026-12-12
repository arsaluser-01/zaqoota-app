import React, { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useMenuCopy } from '../lib/menuCopy';
import { visitBody } from './menuVisitPanel';

export function GuestVisitDialog({ id, open, onDismiss, title, children }: {
  id: string; open: boolean; onDismiss: () => void; title: string; children: ReactNode;
}) {
  const tr = useMenuCopy();
  const labelId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    // The native top layer makes the background inert and restores focus on close.
    dialog.showModal();
    closeRef.current?.focus({ preventScroll: true });
    return () => { if (dialog.open) dialog.close(); };
  }, [open]);

  return <dialog id={id} ref={dialogRef} data-guest-visit-dialog="" aria-labelledby={labelId}
    onCancel={event => { event.preventDefault(); onDismiss(); }}
    className="fixed inset-0 m-auto max-h-[min(85dvh,48rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-[#D9D6C9] bg-[#FAF8F5] p-0 text-start text-[#1C2520] shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-sm dark:border-[#465446] dark:bg-[#1B231D] dark:text-[#F5F2EB]">
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-[#FAF8F5] px-4 py-2 dark:bg-[#1B231D]">
      <h2 id={labelId} className="text-lg font-bold">{title}</h2>
      <button ref={closeRef} type="button" aria-label={tr("Close dialog")} onClick={onDismiss}
        className="grid size-11 shrink-0 place-items-center rounded-full border border-current/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#F6C66A]">
        <X aria-hidden="true" className="size-5" />
      </button>
    </header>
    <div className={visitBody}>{children}</div>
  </dialog>;
}
