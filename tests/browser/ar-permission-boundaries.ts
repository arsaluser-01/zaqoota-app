// Local fixture only: no Supabase connection, network model or camera request.
// The real DishDetails component runs against deterministic device outcomes.
export const fixture = { outcome: 'deny' as 'deny' | 'grant' | 'policy' | 'deny-after-return' | 'generic' | 'pending' | 'hang', attempts: 0, failures: 0, starts: 0 };
export function changed() { window.dispatchEvent(new Event('fixture-change')); }
// Explicit local device-boundary simulation, never imported by the app build.
export function simulateDialogReturn() {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
  document.dispatchEvent(new Event('visibilitychange'));
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  document.dispatchEvent(new Event('visibilitychange'));
  delete (document as any).visibilityState;
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
}
export function logEvent(_code: string, kind: string) {
  if (kind === 'ar_failed') fixture.failures++;
  if (kind === 'ar_start') fixture.starts++;
  changed();
}
export const getPosterUrl = () => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#283618"/><text x="20" y="150" fill="#C5A059" font-size="24">Synthetic photo — no real dish</text></svg>');
export const fetchPublicGalleryPhotos = async () => ({ photos: [] });
const urls = { glbUrl: '/synthetic-no-network.glb', usdzUrl: null, expiresAt: Infinity };
export const useModelDelivery = () => ({ urls, loading: false, error: null, authorizationMs: 0, isFresh: () => true, refresh: async () => {} });
export class SimulatedViewer extends HTMLElement {
  loaded = true;
  canActivateAR = true;
  connectedCallback() { this.textContent = 'Simulated inline 3D — no real camera'; this.style.display = 'block'; setTimeout(() => this.dispatchEvent(new Event('load')), 0); }
  async activateAR() {
    fixture.attempts++; changed();
    if (fixture.outcome === 'hang') await new Promise(() => {});
    if (fixture.outcome === 'pending') {
      await new Promise(resolve => setTimeout(resolve, 1000));
      throw new DOMException('Synthetic delayed denial', 'NotAllowedError');
    }
    if (fixture.outcome === 'generic') throw new Error('Synthetic non-permission failure');
    if (fixture.outcome === 'deny-after-return') simulateDialogReturn();
    // Match the real library's cleanup-event-before-rejection ordering.
    if (fixture.outcome !== 'grant') {
      await Promise.resolve();
      this.dispatchEvent(new CustomEvent('ar-status', { detail: { status: 'not-presenting' } }));
      throw new DOMException('Synthetic access denial', fixture.outcome === 'policy' ? 'SecurityError' : 'NotAllowedError');
    }
    this.dispatchEvent(new CustomEvent('ar-status', { detail: { status: 'session-started' } }));
  }
}
