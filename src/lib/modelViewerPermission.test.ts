import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Exercise the installed, patched ARMixin itself. Only DOM/rendering/device
// boundaries are simulated; its real mode selection, catch/finally and module
// block flag run unchanged. This is not physical camera/placement evidence.
const keys = vi.hoisted(() => ({ renderer: Symbol('renderer'), scene: Symbol('scene') }));
vi.mock('lit/decorators.js', () => ({ property: () => () => {} }));
vi.mock('three', () => ({ Object3D: class {} }));
vi.mock('three/examples/jsm/exporters/USDZExporter.js', () => ({ USDZExporter: class {} }));
vi.mock('@google/model-viewer/lib/constants.js', () => ({
  IS_AR_QUICKLOOK_CANDIDATE: false, IS_IOS_GSA: false,
  IS_SCENEVIEWER_CANDIDATE: false, IS_WEBXR_AR_CANDIDATE: true,
}));
vi.mock('@google/model-viewer/lib/model-viewer-base.js', () => ({
  $renderer: keys.renderer, $scene: keys.scene, $needsRender: Symbol(),
  $progressTracker: Symbol(), $shouldAttemptPreload: Symbol(), $updateSource: Symbol(),
}));
vi.mock('@google/model-viewer/lib/styles/deserializers.js', () => ({
  enumerationDeserializer: () => (value: string) => new Set(value.split(' ')),
}));
vi.mock('@google/model-viewer/lib/three-components/ARRenderer.js', () => ({
  ARStatus: { FAILED: 'failed', NOT_PRESENTING: 'not-presenting', SESSION_STARTED: 'session-started' },
  ARTracking: { TRACKING: 'tracking' },
}));
vi.mock('@google/model-viewer/lib/utilities.js', () => ({ waitForEvent: vi.fn() }));

async function setup() {
  const renderer = Object.assign(new EventTarget(), {
    supportsPresentation: vi.fn(async () => true),
    present: vi.fn(async () => {}),
    stopPresenting: vi.fn(async () => {
      renderer.dispatchEvent(Object.assign(new Event('status'), { status: 'not-presenting' }));
    }),
  });
  const button = { classList: { add: vi.fn(), remove: vi.fn(), contains: () => true },
    addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal('document', { createElement: () => new EventTarget() });
  class Base extends EventTarget {
    shadowRoot = { querySelector: () => button };
    loaded = true;
    src = 'https://example.test/synthetic.glb';
    [keys.renderer] = { arRenderer: renderer };
    [keys.scene] = {};
    connectedCallback() {}
    update(_changes: Map<string, unknown>) {}
    setAttribute() {}
    removeAttribute() {}
  }
  const { ARMixin } = await import('@google/model-viewer/lib/features/ar.js');
  const Viewer = ARMixin(Base as any);
  const createViewer = async () => {
    const viewer = new Viewer() as any;
    viewer.ar = true;
    viewer.arModes = 'webxr quick-look';
    viewer.connectedCallback();
    viewer.update(new Map<string, unknown>([['ar', false], ['arModes', '']]));
    await vi.waitFor(() => expect(viewer.canActivateAR).toBe(true));
    return viewer;
  };
  return { renderer, createViewer, viewer: await createViewer() };
}

describe('real model-viewer permission failure lifecycle (simulated device)', () => {
  beforeEach(() => { vi.resetModules(); vi.spyOn(console, 'warn').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it.each(['NotAllowedError', 'SecurityError'])('returns %s without permanently blocking WebXR or automatically retrying', async name => {
    const { viewer, renderer, createViewer } = await setup();
    const error = new DOMException('Access denied', name);
    renderer.present.mockRejectedValueOnce(error);
    await expect(viewer.activateAR()).rejects.toBe(error);
    expect(renderer.stopPresenting).toHaveBeenCalledOnce();
    expect(renderer.present).toHaveBeenCalledOnce();
    expect(viewer.canActivateAR).toBe(true);
    await viewer.activateAR(); // Later explicit user retry, now granted.
    expect(renderer.present).toHaveBeenCalledTimes(2);
    const otherDish = await createViewer();
    await otherDish.activateAR();
    expect(renderer.present).toHaveBeenCalledTimes(3);
  });

  it('allows repeated denials and a later grant without a page reload', async () => {
    const { viewer, renderer } = await setup();
    const error = new DOMException('Blocked in browser settings', 'NotAllowedError');
    renderer.present.mockRejectedValueOnce(error).mockRejectedValueOnce(error);
    await expect(viewer.activateAR()).rejects.toBe(error);
    await expect(viewer.activateAR()).rejects.toBe(error);
    expect(renderer.present).toHaveBeenCalledTimes(2);
    await viewer.activateAR();
    expect(renderer.present).toHaveBeenCalledTimes(3);
  });

  it('preserves a successful session and exit/relaunch', async () => {
    const { viewer, renderer } = await setup();
    await viewer.activateAR();
    renderer.dispatchEvent(Object.assign(new Event('status'), { status: 'session-started' }));
    await renderer.stopPresenting();
    await viewer.activateAR();
    expect(renderer.present).toHaveBeenCalledTimes(2);
  });

  it('keeps the existing fallback for genuine capability failures', async () => {
    const { viewer, renderer } = await setup();
    renderer.present.mockRejectedValueOnce(new DOMException('Unsupported device', 'NotSupportedError'));
    await viewer.activateAR();
    expect(viewer.canActivateAR).toBe(false);
    expect(renderer.present).toHaveBeenCalledOnce();
  });
});
