/** Only opened 3D dishes load the viewer runtime. Concurrent preparations share
 * one import; a failed chunk can be retried through the existing dish retry. */
export function createModelViewerLoader(load: () => Promise<unknown>, defined: () => boolean) {
  let pending: Promise<void> | undefined;
  return () => {
    if (defined()) return Promise.resolve();
    return pending ??= load().then(() => undefined).catch(error => { pending = undefined; throw error; });
  };
}
export const loadModelViewer = createModelViewerLoader(() => import('@google/model-viewer'),
  () => typeof customElements !== 'undefined' && Boolean(customElements.get('model-viewer')));
