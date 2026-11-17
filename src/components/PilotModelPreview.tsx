import React, { useEffect, useRef, useState } from 'react';
import '@google/model-viewer';
import { readPilotPreview } from '../lib/pilotPreview';
import { createArLaunchGuard } from '../lib/arLaunchGuard';
import { supabase } from '../lib/supabase';
import { modelReadinessTiming, ModelReadinessTiming } from '../lib/modelTimings';

/** Temporary operator comparison page; it cannot publish models or change approval. */
export function PilotModelPreview() {
  const [preview, setPreview] = useState(() => readPilotPreview(window.location.hash, import.meta.env.VITE_SUPABASE_URL));
  const [access] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('access'));
  const [itemId, setItemId] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('item') || '');
  const [models, setModels] = useState<{ id: string; name: string }[]>([]);
  const [authorizing, setAuthorizing] = useState(Boolean(access));
  const [authorizationMs, setAuthorizationMs] = useState<number | null>(null);
  const [timing, setTiming] = useState<ModelReadinessTiming | null>(null);
  const [variant, setVariant] = useState<'original' | 'candidate'>('candidate');
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('Preparing 3D…');
  const [launching, setLaunching] = useState(false);
  const [expired, setExpired] = useState(false);
  const viewer = useRef<any>(null);
  const guard = useRef(createArLaunchGuard());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!access || !/^[a-f0-9]{64}$/.test(access) || !supabase) { setAuthorizing(false); return; }
    const abort = new AbortController(); let mounted = true;
    setPreview(null); setReady(false); setExpired(false); setAuthorizing(true); setAuthorizationMs(null); setTiming(null);
    const start = performance.now();
    supabase.functions.invoke('pilot-model-staging', { headers: { 'x-preview-token': access }, body: { item_id: itemId }, signal: abort.signal }).then(({ data, error }) => {
      if (!mounted) return;
      const result = !error && readPilotPreview('#preview=' + encodeURIComponent(JSON.stringify(data)), import.meta.env.VITE_SUPABASE_URL);
      if (!result) { setMessage('Private preview is unavailable or expired. Request a fresh link.'); return; }
      setPreview(result); setAuthorizationMs(Math.round(performance.now() - start));
      setModels(Array.isArray(data.models) ? data.models.filter((m: any) => typeof m.id === 'string' && typeof m.name === 'string') : []);
    }).catch(() => { if (mounted) setMessage('Could not authorize the preview.'); }).finally(() => { if (mounted) setAuthorizing(false); });
    return () => { mounted = false; abort.abort(); };
  }, [access, itemId]);
  const reset = () => {
    guard.current.reset(); setLaunching(false);
    if (timer.current) clearTimeout(timer.current);
  };
  useEffect(() => {
    const meta = document.createElement('meta'); meta.name = 'robots'; meta.content = 'noindex,nofollow,noarchive';
    document.head.appendChild(meta);
    const referrer = document.createElement('meta'); referrer.name = 'referrer'; referrer.content = 'no-referrer';
    document.head.appendChild(referrer);
    return () => { meta.remove(); referrer.remove(); guard.current.reset(); if (timer.current) clearTimeout(timer.current); };
  }, []);
  useEffect(() => {
    if (!preview) return;
    const timeout = setTimeout(() => setExpired(true), Math.max(0, preview.expiresAt - Date.now()));
    return () => clearTimeout(timeout);
  }, [preview]);
  useEffect(() => {
    const el = viewer.current; if (!el) return;
    const load = () => {
      setReady(true); setMessage('Ready. Compare appearance and table scale.');
      setTiming(modelReadinessTiming(performance.getEntriesByName(preview![variant], 'resource') as PerformanceResourceTiming[], performance.now()));
    };
    const error = () => { reset(); setReady(false); setMessage('Could not load this copy. Request a fresh private preview.'); };
    const ar = (event: any) => {
      if (event.detail?.status === 'session-started' && timer.current) clearTimeout(timer.current);
      if (['not-presenting', 'failed'].includes(event.detail?.status)) reset();
    };
    let hidden = false;
    const resume = () => { if (document.hidden) hidden = true; else if (hidden) { hidden = false; reset(); } };
    el.addEventListener('load', load); el.addEventListener('error', error); el.addEventListener('ar-status', ar);
    document.addEventListener('visibilitychange', resume);
    if (el.loaded) load();
    return () => { el.removeEventListener('load', load); el.removeEventListener('error', error); el.removeEventListener('ar-status', ar); document.removeEventListener('visibilitychange', resume); reset(); };
  }, [variant, preview, authorizing, expired]);
  if (authorizing) return <main className="p-8">Authorizing private preview…</main>;
  if (!preview || expired) return <main className="p-8">This private preview is missing or expired. Request a fresh link. No model was published.</main>;
  const launch = () => {
    if (!ready || !viewer.current?.canActivateAR) { setMessage('AR is unavailable here. Use a supported phone browser.'); return; }
    const attempt = guard.current.begin(); if (attempt === null) return;
    setLaunching(true);
    timer.current = setTimeout(() => { if (guard.current.isCurrent(attempt)) { reset(); setMessage('AR did not start. Try again.'); } }, 15000);
    try { Promise.resolve(viewer.current.activateAR()).catch(() => { if (guard.current.isCurrent(attempt)) { reset(); setMessage('AR failed. Try again.'); } }); }
    catch { reset(); setMessage('AR failed. Try again.'); }
  };
  return <main className="max-w-3xl mx-auto p-5 space-y-4">
    <h1 className="text-2xl font-bold">Private comparison: {preview.name}</h1>
    {models.length > 1 && <label>Dish <select className="border p-2 rounded" value={itemId} disabled={launching} onChange={e => setItemId(e.target.value)}>
      {models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
    </select></label>}
    <p>Unpublished candidate. Compare textures, shape, portion size and table placement before approval. The original is preserved.</p>
    <div className="flex gap-3">{(['original', 'candidate'] as const).map(value => <button key={value} disabled={launching || variant === value} aria-pressed={variant === value}
      className="border rounded-xl p-3" onClick={() => { reset(); setReady(false); setTiming(null); setMessage('Preparing 3D…'); setVariant(value); }}>{value === 'original' ? 'Original' : 'Optimized copy'}</button>)}</div>
    <div className="h-[55vh] min-h-64 rounded-xl bg-white">
      <model-viewer key={variant} ref={(el: any) => { viewer.current = el; }} src={preview[variant]} alt={preview.name}
        className="dish-model-viewer" ar ar-modes="webxr scene-viewer quick-look" camera-controls loading="eager" reveal="auto" shadow-intensity="1" exposure="1">
        <span slot="ar-button" hidden aria-hidden="true" />
      </model-viewer>
    </div>
    <p role="status">{message}</p>
    <p className="text-xs">Preview authorization: {authorizationMs == null ? 'pre-authorized link' : `${authorizationMs} ms`} ·
      Download: {timing ? `${timing.downloadMs} ms` : 'unavailable'} ·
      Post-download readiness: {timing ? `${timing.postDownloadMs} ms` : 'unavailable'}. Includes decoding/rendering, not a pure GPU benchmark. Cached runs differ.</p>
    <button disabled={!ready || launching} className="border rounded-xl p-4 w-full" onClick={launch}>{launching ? 'Opening AR…' : ready ? 'View on your table' : 'Preparing 3D…'}</button>
    <p>This preview expires after 15 minutes. It does not change the customer menu or approve either copy. iPhone uses model-viewer’s generated Quick Look model because these originals have no USDZ companion.</p>
  </main>;
}
