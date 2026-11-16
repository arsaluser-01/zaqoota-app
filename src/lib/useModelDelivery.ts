import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, getGlbUrl, getUsdzUrl } from './supabase';
import { ModelUrls, modelUrlsAreFresh, requestModelUrls } from './modelDelivery';
import { loadModelViewer } from './modelViewerLoader';

export function useModelDelivery(code: string, itemId: string | number, requested: boolean,
  glbPath: string | null, usdzPath: string | null, pauseRefresh: () => boolean) {
  const [urls, setUrls] = useState<ModelUrls | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authorizationMs, setAuthorizationMs] = useState<number | null>(null);
  const generation = useRef(0);
  const pending = useRef<Promise<void> | null>(null);
  const requestAbort = useRef<AbortController | null>(null);
  const pause = useRef(pauseRefresh);
  pause.current = pauseRefresh;
  const refresh = useCallback(() => {
    if (pending.current) return pending.current;
    const id = generation.current;
    const abort = new AbortController();
    requestAbort.current = abort;
    setLoading(true);
    setError(null);
    const job = Promise.resolve().then(async () => {
      const started = performance.now();
      try {
        let authorizationDuration = 0;
        const [next] = await Promise.all([(async () => {
        let next: ModelUrls;
        if (code.toLowerCase() === 'demo') {
          const glbUrl = getGlbUrl(glbPath);
          if (!glbUrl) throw new Error('Demo model unavailable.');
          next = { glbUrl, usdzUrl: getUsdzUrl(usdzPath), expiresAt: Infinity };
        } else {
          if (!supabase) throw new Error('Model access is not configured.');
          next = await requestModelUrls(supabase, import.meta.env.VITE_SUPABASE_URL, code, itemId, abort.signal);
        }
        authorizationDuration = performance.now() - started;
        return next;
        })(), loadModelViewer()]);
        if (id === generation.current && !abort.signal.aborted) {
          setAuthorizationMs(Math.round(authorizationDuration));
          performance.measure('zaqoota-model-authorization', { start: started, end: started + authorizationDuration });
          setUrls(next);
        }
      } catch {
        if (id === generation.current && !abort.signal.aborted) {
          setUrls(null);
          setError('We could not prepare this model. Try again or use the photos.');
        }
      } finally {
        if (id === generation.current) { setLoading(false); pending.current = null; }
      }
    });
    pending.current = job;
    return job;
  }, [code, itemId, glbPath, usdzPath]);

  useEffect(() => {
    generation.current += 1;
    pending.current = null;
    setUrls(null);
    setError(null);
    setAuthorizationMs(null);
    if (requested) void refresh();
    return () => {
      generation.current += 1;
      requestAbort.current?.abort();
      pending.current = null;
    };
  }, [requested, refresh]);
  useEffect(() => {
    if (!requested || !urls || code.toLowerCase() === 'demo') return;
    let timer: ReturnType<typeof setTimeout>;
    const renew = () => {
      if (pause.current() || document.visibilityState === 'hidden') {
        timer = setTimeout(renew, 15000);
      } else void refresh();
    };
    timer = setTimeout(renew, Math.max(1000, urls.expiresAt - Date.now() - 60000));
    const resume = () => { if (!modelUrlsAreFresh(urls) && !pause.current()) void refresh(); };
    window.addEventListener('focus', resume);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', resume);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [code, requested, urls, refresh]);
  return { urls, loading, error, authorizationMs, refresh, isFresh: () => modelUrlsAreFresh(urls) };
}
