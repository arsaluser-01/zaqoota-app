import { describe, expect, it, vi } from 'vitest';
import { activateModal } from './modalLifecycle';
function fixture() {
  const trigger = { isConnected: true, focus: vi.fn() };
  const doc = { activeElement: trigger, body: { style: { overflow: 'auto' } } };
  const createDialog = () => {
    const closeButton = { isConnected: true, focus: vi.fn(() => { doc.activeElement = closeButton; }) };
    const modal = { ownerDocument: doc, open: false, addEventListener: vi.fn((_type: string, _handler: unknown) => {}), removeEventListener: vi.fn(), showModal: vi.fn(() => { modal.open = true; }), close: vi.fn(() => { modal.open = false; }), querySelector: () => closeButton, contains: (el: unknown) => el === closeButton };
    return { dialog: modal as unknown as HTMLDialogElement, closeButton, modal };
  };
  return { doc, trigger, createDialog };
}
describe('shared native modal lifecycle', () => {
  it('opens, focuses Close, locks scroll and restores original focus/overflow', () => {
    const f = fixture(), m = f.createDialog(); const release = activateModal(m.dialog, '[data-close]');
    expect(m.modal.open).toBe(true); expect(m.closeButton.focus).toHaveBeenCalledOnce(); expect(f.doc.body.style.overflow).toBe('hidden');
    release(); expect(m.modal.open).toBe(false); expect(f.doc.body.style.overflow).toBe('auto'); expect(f.trigger.focus).toHaveBeenCalledOnce();
  });
  it('keeps scroll locked and returns focus into the underlying modal on top dismissal', () => {
    const f = fixture(), lower = f.createDialog(), upper = f.createDialog();
    const closeLower = activateModal(lower.dialog, 'button'), closeUpper = activateModal(upper.dialog, 'button');
    closeUpper(); expect(f.doc.body.style.overflow).toBe('hidden'); expect(lower.closeButton.focus).toHaveBeenCalledTimes(2); closeLower(); expect(f.doc.body.style.overflow).toBe('auto');
  });
  it('does not unlock or steal focus when a lower dialog unmounts first', () => {
    const f = fixture(), lower = f.createDialog(), upper = f.createDialog();
    const closeLower = activateModal(lower.dialog, 'button'), closeUpper = activateModal(upper.dialog, 'button');
    closeLower(); expect(f.doc.body.style.overflow).toBe('hidden'); expect(f.trigger.focus).not.toHaveBeenCalled(); closeUpper(); expect(f.doc.body.style.overflow).toBe('auto');
  });
  it('cleanup is idempotent under repeated unmount/strict-effect cleanup', () => {
    const f = fixture(), m = f.createDialog(); const close = activateModal(m.dialog, 'button'); close(); close();
    expect(m.modal.close).toHaveBeenCalledOnce(); expect(f.trigger.focus).toHaveBeenCalledOnce();
  });
  it('restores scroll if native opening throws', () => {
    const f = fixture(), m = f.createDialog(); m.modal.showModal.mockImplementation(() => { throw Error('cannot open'); });
    expect(() => activateModal(m.dialog, 'button')).toThrow('cannot open'); expect(f.doc.body.style.overflow).toBe('auto');
  });
  it('wraps Tab and Shift+Tab between the current visible controls', () => {
    const f = fixture(), m = f.createDialog();
    const first = { tabIndex: 0, getClientRects: () => [1], closest: () => null, focus: vi.fn() };
    const last = { ...first, focus: vi.fn() };
    (m.modal as any).querySelectorAll = () => [first, last];
    const release = activateModal(m.dialog, 'button');
    const handler = m.modal.addEventListener.mock.calls[0][1] as unknown as (event: any) => void;
    (f.doc as any).activeElement = last;
    const next = { key: 'Tab', shiftKey: false, preventDefault: vi.fn() }; handler(next);
    expect(next.preventDefault).toHaveBeenCalledOnce(); expect(first.focus).toHaveBeenCalledOnce();
    (f.doc as any).activeElement = first;
    const previous = { key: 'Tab', shiftKey: true, preventDefault: vi.fn() }; handler(previous);
    expect(previous.preventDefault).toHaveBeenCalledOnce(); expect(last.focus).toHaveBeenCalledOnce(); release();
  });
  it('does not focus a trigger removed during a route change', () => {
    const f = fixture(), m = f.createDialog(); const close = activateModal(m.dialog, 'button'); f.trigger.isConnected = false; close(); expect(f.trigger.focus).not.toHaveBeenCalled();
  });
});

it('returns focus inside the underlying dialog when the nested trigger disappears', () => {
  const f = fixture(), lower = f.createDialog(), upper = f.createDialog();
  const closeLower = activateModal(lower.dialog, '[data-close]');
  const closeUpper = activateModal(upper.dialog, '[data-close]');
  lower.closeButton.isConnected = false;
  const alternate = { isConnected: true, focus: vi.fn() };
  lower.modal.querySelector = () => alternate;
  closeUpper();
  expect(alternate.focus).toHaveBeenCalledOnce();
  closeLower();
});

it('does not move focus again when the browser already put it in the underlying dialog', () => {
  const f = fixture(), lower = f.createDialog(), upper = f.createDialog();
  const closeLower = activateModal(lower.dialog, 'button');
  const closeUpper = activateModal(upper.dialog, 'button');
  lower.closeButton.isConnected = false;
  const alreadyFocused = { isConnected: true, focus: vi.fn() };
  (f.doc as any).activeElement = alreadyFocused;
  lower.modal.contains = element => element === alreadyFocused;
  closeUpper();
  expect(lower.closeButton.focus).toHaveBeenCalledOnce();
  expect(alreadyFocused.focus).not.toHaveBeenCalled();
  closeLower();
});
