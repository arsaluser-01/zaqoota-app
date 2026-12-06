interface ModalEntry { dialog: HTMLDialogElement; initialFocus: string; }
interface ModalState { overflow: string; stack: ModalEntry[]; }
const states = new WeakMap<Document, ModalState>();
/** Native modal supplies inert background, Escape and tab containment; share scroll/focus cleanup. */
export function activateModal(dialog: HTMLDialogElement, initialFocus: string, fallbackFocus?: string): () => void {
  const doc = dialog.ownerDocument;
  const previousFocus = doc.activeElement as HTMLElement | null;
  let state = states.get(doc);
  if (!state) { state = { overflow: doc.body.style.overflow, stack: [] }; states.set(doc, state); }
  const entry = { dialog, initialFocus };
  state.stack.push(entry);
  doc.body.style.overflow = 'hidden';
  const trapTab = (event: KeyboardEvent) => {
    if (event.key !== 'Tab' || state!.stack.at(-1) !== entry) return;
    const controls = Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'))
      .filter(el => el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.closest('[hidden], [inert]'));
    const first = controls[0], last = controls.at(-1);
    if (!first) { event.preventDefault(); return; }
    if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  dialog.addEventListener('keydown', trapTab);
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    dialog.removeEventListener('keydown', trapTab);
    const wasTop = state!.stack.at(-1) === entry;
    state!.stack = state!.stack.filter(open => open !== entry);
    if (dialog.open) dialog.close();
    const top = state!.stack.at(-1);
    if (!top) { doc.body.style.overflow = state!.overflow; states.delete(doc); }
    if (!wasTop) return;
    if (top) {
      const under = top.dialog;
      if (previousFocus?.isConnected && under.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
      else if (!under.contains(doc.activeElement)) under.querySelector<HTMLElement>(top.initialFocus)?.focus({ preventScroll: true });
      return;
    }
    const returnFocus = previousFocus?.isConnected ? previousFocus : fallbackFocus ? doc.querySelector<HTMLElement>(fallbackFocus) : null;
    returnFocus?.focus({ preventScroll: true });
  };
  try { dialog.showModal(); dialog.querySelector<HTMLElement>(initialFocus)?.focus({ preventScroll: true }); }
  catch (error) { release(); throw error; }
  return release;
}
