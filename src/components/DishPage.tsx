import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MenuItem, MenuItemPhoto } from '../types/menu';
import {
  getPosterUrl,
  getGlbUrl,
  getUsdzUrl,
  logEvent,
  fetchPublicGalleryPhotos,
} from '../lib/supabase';
import {
  ArrowLeft,
  Box,
  ImageOff,
  Rotate3d,
  Sparkles,
  Info,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Images,
} from 'lucide-react';

interface DishPageProps {
  item: MenuItem;
  code: string;
  tableId: string | null;
  currency: string;
  onBack: () => void;
}

export const DishPage: React.FC<DishPageProps> = ({
  item,
  code,
  tableId,
  currency,
  onBack,
}) => {
  // Requirement 1 & 6: Explicit display mode and cleanly separated states
  const [viewMode, setViewMode] = useState<'photos' | '3d'>('photos');
  const [isModelReady, setIsModelReady] = useState(false);
  const [isModelDownloading, setIsModelDownloading] = useState(false);
  const [modelError, setModelError] = useState(false);
  const [modelRetryKey, setModelRetryKey] = useState(0);
  const [arUnsupported, setArUnsupported] = useState(false);
  const [isArLaunching, setIsArLaunching] = useState(false);

  // Gallery state
  const [galleryPhotos, setGalleryPhotos] = useState<MenuItemPhoto[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Set<string | number>>(new Set());
  const touchStartXRef = useRef<number | null>(null);
  const lastRefreshTimeRef = useRef<number>(0);

  const modelViewerRef = useRef<any>(null);
  const arLaunchPendingRef = useRef<boolean>(false);
  const hasLoggedArStartRef = useRef<boolean>(false);
  const arLaunchTimeoutRef = useRef<any>(null);
  const arSessionActiveRef = useRef<boolean>(false);
  const arFailureLoggedRef = useRef<boolean>(false);

  // Performance telemetry refs
  const modelLoadStartTimeRef = useRef<number>(0);
  const downloadFinishedTimeRef = useRef<number>(0);
  const arLaunchStartTimeRef = useRef<number>(0);

  // Requirement STEP 2: On-device diagnostic display state for mobile testing
  const [diagnosticInfo, setDiagnosticInfo] = useState({
    canActivateAR: false,
    loaded: false,
    isConnected: false,
    arMode: 'none',
    arStatus: 'idle',
    lastEvent: 'mount',
    launchLatencyMs: 0,
    showHud: false,
  });

  // Targeted diagnostic logging (no credentials)
  const logDiagnostic = useCallback(
    (event: string, payload?: Record<string, any>) => {
      const viewer = modelViewerRef.current;
      const diagData = {
        viewMode,
        isModelReady,
        isArLaunching,
        modelError,
        viewerLoaded: viewer?.loaded,
        viewerCanActivateAR: viewer?.canActivateAR,
        viewerIsConnected: viewer?.isConnected,
        viewerArMode: viewer?.arMode,
        ...payload,
      };
      console.log(`[Zaqoota Diagnostic] [${event}]`, diagData);
    },
    [viewMode, isModelReady, isArLaunching, modelError]
  );

  // Keep the cover photo from the public posters bucket
  const posterUrl = getPosterUrl(item.poster_path);
  const glbUrl = getGlbUrl(item.glb_path);
  const usdzUrl = getUsdzUrl(item.usdz_path);
  const has3D = Boolean(glbUrl);

  // Initialize download timer when 3D model URL is present
  useEffect(() => {
    if (has3D) {
      modelLoadStartTimeRef.current = performance.now();
      downloadFinishedTimeRef.current = 0;
      setIsModelDownloading(true);
      setIsModelReady(false);
      logDiagnostic('INIT_3D', { glbPresent: true, usdzPresent: Boolean(usdzUrl) });
    }
  }, [has3D, glbUrl, usdzUrl, logDiagnostic]);

  // Handle return-from-AR lifecycle across browser visibility, pageshow, and focus
  // Preserves viewMode without altering it; unlocks AR launch state and clears fallback timers
  useEffect(() => {
    const handleBrowserResume = (eventName: string) => {
      const viewer = modelViewerRef.current;
      logDiagnostic('BROWSER_RESUME', {
        eventName,
        visibility: document.visibilityState,
        viewerLoaded: viewer?.loaded,
        canActivateAR: viewer?.canActivateAR,
      });

      setIsArLaunching(false);
      arLaunchPendingRef.current = false;
      arSessionActiveRef.current = false;

      // Crucial root cause fix: If model is loaded in memory, ensure modelError is NOT true
      if (viewer?.loaded) {
        setModelError(false);
        setIsModelReady(true);
        setIsModelDownloading(false);
      }

      setDiagnosticInfo((prev) => ({
        ...prev,
        lastEvent: `resume:${eventName}`,
        isArLaunching: false,
        loaded: Boolean(viewer?.loaded),
        canActivateAR: Boolean(viewer?.canActivateAR),
        isConnected: Boolean(viewer?.isConnected),
        arMode: String(viewer?.arMode || 'unknown'),
      }));

      if (arLaunchTimeoutRef.current) {
        clearTimeout(arLaunchTimeoutRef.current);
        arLaunchTimeoutRef.current = null;
      }

      // If Scene Viewer fallback hash was appended, clean it up without reload
      if (window.location.hash.includes('model-viewer-no-ar-fallback')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    };

    const handleVisibilityChange = () => {
      logDiagnostic('VISIBILITY_CHANGE', { state: document.visibilityState });
      if (document.visibilityState === 'visible') {
        handleBrowserResume('visibilitychange:visible');
      } else {
        setDiagnosticInfo((prev) => ({ ...prev, lastEvent: 'visibility:hidden (in AR)' }));
      }
    };

    const onPageShow = () => handleBrowserResume('pageshow');
    const onFocus = () => handleBrowserResume('focus');

    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (arLaunchTimeoutRef.current) {
        clearTimeout(arLaunchTimeoutRef.current);
      }
    };
  }, [logDiagnostic]);

  // Requirement 3: Fetch additional gallery photos from the Edge Function
  // using the actual restaurant public code and dish ID
  useEffect(() => {
    let isMounted = true;
    lastRefreshTimeRef.current = 0;

    // If item.photos already has temporary signed URLs (e.g. from parent fetch), use them
    if (
      item.photos &&
      item.photos.length > 0 &&
      item.photos.some((p) => p.url && (p.url.startsWith('http://') || p.url.startsWith('https://')))
    ) {
      setGalleryPhotos(item.photos);
      return;
    }

    fetchPublicGalleryPhotos(code, item.id).then(({ photos }) => {
      if (!isMounted) return;
      if (photos && photos.length > 0) {
        setGalleryPhotos(photos);
      } else {
        // Requirement 6: If endpoint fails, keep cover visible and show no broken placeholders
        setGalleryPhotos([]);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [code, item.id, item.photos]);

  // Requirement 9: Handle expired signed URLs by fetching fresh ones when needed
  // Requirement 6: If an image fails to load, keep cover visible and show no broken image placeholders
  const handlePhotoError = useCallback(
    async (failedPhotoId: string | number) => {
      if (failedPhotoId === 'cover') {
        setBrokenPhotoIds((prev) => new Set(prev).add('cover'));
        return;
      }

      // If a gallery photo failed, its temporary signed URL may have expired.
      // Re-fetch fresh signed URLs from Edge Function if not recently fetched.
      const now = Date.now();
      if (now - lastRefreshTimeRef.current > 5000) {
        lastRefreshTimeRef.current = now;
        try {
          const { photos: freshPhotos } = await fetchPublicGalleryPhotos(code, item.id);
          if (freshPhotos && freshPhotos.length > 0) {
            setGalleryPhotos(freshPhotos);
            setBrokenPhotoIds((prev) => {
              const next = new Set(prev);
              freshPhotos.forEach((p) => next.delete(p.id));
              return next;
            });
            const stillPresent = freshPhotos.find((p) => p.id === failedPhotoId);
            if (stillPresent?.url) {
              // Successfully refreshed signed URL
              return;
            }
          }
        } catch {
          // Re-fetch failed
        }
      }

      // If re-fetch didn't restore the photo or already attempted, gracefully omit it
      // so no broken placeholders appear in the customer view (Requirement 6)
      setBrokenPhotoIds((prev) => new Set(prev).add(failedPhotoId));
    },
    [code, item.id]
  );

  // Requirement 4 & 5: Construct combined list of cover + gallery photos,
  // preserving returned gallery ordering and avoiding duplicate slides
  const allPhotos = React.useMemo(() => {
    const list: { id: string | number; url: string; isCover: boolean; sortOrder: number }[] = [];
    const seenUrls = new Set<string>();
    const seenIds = new Set<string | number>();

    // 1. Cover photo always first (from public posters bucket)
    if (posterUrl && !brokenPhotoIds.has('cover')) {
      list.push({ id: 'cover', url: posterUrl, isCover: true, sortOrder: 0 });
      seenUrls.add(posterUrl);
      seenIds.add('cover');
    }

    // 2. Additional gallery photos from Edge Function signed URLs
    // Strictly preserve returned sort_order, exclude broken slides and duplicates
    const validGallery = [...galleryPhotos]
      .filter((p) => p && p.url && !brokenPhotoIds.has(p.id))
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    validGallery.forEach((photo, idx) => {
      if (photo.url && !seenUrls.has(photo.url) && !seenIds.has(photo.id)) {
        list.push({
          id: photo.id || `gallery-${idx}`,
          url: photo.url,
          isCover: false,
          sortOrder: photo.sort_order ?? idx + 1,
        });
        seenUrls.add(photo.url);
        seenIds.add(photo.id);
      }
    });

    return list;
  }, [posterUrl, galleryPhotos, brokenPhotoIds]);

  // Reset active photo index if it exceeds list
  useEffect(() => {
    if (activePhotoIndex >= allPhotos.length && allPhotos.length > 0) {
      setActivePhotoIndex(0);
    }
  }, [allPhotos.length, activePhotoIndex]);

  // Touch swipe gesture handlers for mobile (Requirement 4)
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartXRef.current - touchEndX;

    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        // Swiped left -> next
        handleNextPhoto();
      } else {
        // Swiped right -> prev
        handlePrevPhoto();
      }
    }
    touchStartXRef.current = null;
  };

  const handlePrevPhoto = useCallback(() => {
    if (allPhotos.length <= 1) return;
    setActivePhotoIndex((prev) => (prev === 0 ? allPhotos.length - 1 : prev - 1));
  }, [allPhotos.length]);

  const handleNextPhoto = useCallback(() => {
    if (allPhotos.length <= 1) return;
    setActivePhotoIndex((prev) => (prev === allPhotos.length - 1 ? 0 : prev + 1));
  }, [allPhotos.length]);

  // Keyboard navigation for desktop accessibility (disabled in 3D mode)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (viewMode === '3d' || allPhotos.length <= 1) return;
      if (e.key === 'ArrowLeft') {
        handlePrevPhoto();
      } else if (e.key === 'ArrowRight') {
        handleNextPhoto();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, allPhotos.length, handlePrevPhoto, handleNextPhoto]);

  // Requirement: log item_view event once per dish visit
  useEffect(() => {
    logEvent(code, 'item_view', tableId, item.id);
  }, [code, tableId, item.id]);

  const failArLaunch = useCallback((reason: string, error?: unknown) => {
    if (arLaunchTimeoutRef.current) {
      clearTimeout(arLaunchTimeoutRef.current);
      arLaunchTimeoutRef.current = null;
    }
    setIsArLaunching(false);
    arLaunchPendingRef.current = false;
    arSessionActiveRef.current = false;
    if (!arFailureLoggedRef.current) {
      arFailureLoggedRef.current = true;
      logEvent(code, 'ar_failed', tableId, item.id);
    }
    const errorText = error === undefined ? '' : String(error);
    logDiagnostic(reason, { error: errorText || undefined });
    setDiagnosticInfo((prev) => ({
      ...prev,
      isArLaunching: false,
      lastEvent: errorText ? `${reason}: ${errorText}` : reason,
    }));
  }, [code, tableId, item.id, logDiagnostic]);

  // Activate AR directly using supported Google model-viewer API
  const activateArDirectly = useCallback(() => {
    const viewer = modelViewerRef.current;
    if (!viewer) {
      logDiagnostic('ACTIVATE_AR_ERROR', { error: 'modelViewer ref is null' });
      setIsArLaunching(false);
      arLaunchPendingRef.current = false;
      return;
    }

    if (typeof viewer.activateAR === 'function') {
      try {
        const tapToRequestMs = arLaunchStartTimeRef.current ? performance.now() - arLaunchStartTimeRef.current : 0;
        logDiagnostic('ACTIVATE_AR_CALL', {
          loaded: viewer.loaded,
          arMode: viewer.arMode,
          canActivateAR: viewer.canActivateAR,
          isConnected: viewer.isConnected,
          tapToRequestMs,
        });

        setDiagnosticInfo((prev) => ({
          ...prev,
          loaded: Boolean(viewer.loaded),
          canActivateAR: Boolean(viewer.canActivateAR),
          isConnected: Boolean(viewer.isConnected),
          arMode: String(viewer.arMode || 'pending'),
          launchLatencyMs: Math.round(tapToRequestMs),
          lastEvent: `activateAR() requested (${tapToRequestMs.toFixed(1)}ms)`,
        }));

        const activationResult = (viewer as any).activateAR();
        if (activationResult && typeof activationResult.then === 'function') {
          Promise.resolve(activationResult).catch((err) => {
            failArLaunch('ACTIVATE_AR_REJECTED', err);
          });
        }
      } catch (err) {
        failArLaunch('ACTIVATE_AR_EXCEPTION', err);
      }
    } else {
      logDiagnostic('ACTIVATE_AR_UNSUPPORTED', { error: 'viewer.activateAR is not a function' });
      setArUnsupported(true);
      setIsArLaunching(false);
      arLaunchPendingRef.current = false;
      setDiagnosticInfo((prev) => ({
        ...prev,
        isArLaunching: false,
        lastEvent: 'viewer.activateAR is not a function',
      }));
    }
  }, [failArLaunch, logDiagnostic]);

  // Event handlers permanently attached to the stable <model-viewer>
  useEffect(() => {
    if (!has3D) return;

    const el = modelViewerRef.current;
    if (!el) return;

    // Check if element was already loaded in memory
    if (el.loaded) {
      setIsModelReady(true);
      setIsModelDownloading(false);
      setModelError(false);
      logDiagnostic('MODEL_ALREADY_LOADED', { loaded: true, canActivateAR: el.canActivateAR });
      setDiagnosticInfo((prev) => ({
        ...prev,
        loaded: true,
        canActivateAR: Boolean(el.canActivateAR),
        isConnected: Boolean(el.isConnected),
        arMode: String(el.arMode || 'none'),
      }));
    }

    const handleArStatus = (event: any) => {
      const status = event?.detail?.status;
      logDiagnostic('AR_STATUS_EVENT', { status });

      setDiagnosticInfo((prev) => ({
        ...prev,
        arStatus: String(status),
        lastEvent: `ar-status: ${status}`,
        loaded: Boolean(el.loaded),
        canActivateAR: Boolean(el.canActivateAR),
      }));

      if (status === 'session-started') {
        if (arLaunchTimeoutRef.current) { clearTimeout(arLaunchTimeoutRef.current); arLaunchTimeoutRef.current = null; }
        setIsArLaunching(false);
        arLaunchPendingRef.current = false;
        arSessionActiveRef.current = true;
        if (arLaunchStartTimeRef.current) {
          const elapsed = performance.now() - arLaunchStartTimeRef.current;
          console.log(`[Zaqoota AR Performance] AR session started in ${elapsed.toFixed(0)}ms`);
        }
        if (!hasLoggedArStartRef.current) {
          hasLoggedArStartRef.current = true;
          logEvent(code, 'ar_start', tableId, item.id);
        }
      } else if (status === 'object-placed') {
        if (arLaunchStartTimeRef.current) {
          const elapsed = performance.now() - arLaunchStartTimeRef.current;
          console.log(
            `[Zaqoota AR Performance] Dish placed on surface in ${elapsed.toFixed(0)}ms (surface plane tracking acquired)`
          );
        }
      } else if (status === 'not-presenting') {
        if (arLaunchTimeoutRef.current) { clearTimeout(arLaunchTimeoutRef.current); arLaunchTimeoutRef.current = null; }
        setIsArLaunching(false);
        arLaunchPendingRef.current = false;
        arSessionActiveRef.current = false;
        hasLoggedArStartRef.current = false;
        // Ensure model error is not falsely active after returning
        if (el.loaded) {
          setModelError(false);
          setIsModelReady(true);
        }
        logDiagnostic('AR_SESSION_ENDED', { message: 'Returned from AR, controls ready' });
      } else if (status === 'failed') {
        if (!el.canActivateAR) {
          setArUnsupported(true);
        }
        failArLaunch('AR_FAILED', event?.detail);
      }
    };

    const handleModelProgress = (event: any) => {
      const progress = event?.detail?.totalProgress ?? 0;
      if (progress >= 1 && !downloadFinishedTimeRef.current && modelLoadStartTimeRef.current) {
        downloadFinishedTimeRef.current = performance.now();
        const downloadMs = downloadFinishedTimeRef.current - modelLoadStartTimeRef.current;
        console.log(`[Zaqoota 3D Performance] GLB binary downloaded in ${downloadMs.toFixed(0)}ms`);
      }
    };

    // CRITICAL ROOT CAUSE FIX:
    // model-viewer dispatches 'error' with detail: { type: 'webglcontextlost' } whenever
    // Android suspends Chrome to open native camera/Scene Viewer activities.
    // This is NOT a broken model; WebGL context is restored upon returning.
    // Only true 'loadfailure' should trigger fatal modelError!
    const handleModelError = (event: any) => {
      const detail = event?.detail;
      const errorType = detail?.type;
      logDiagnostic('MODEL_ERROR_EVENT', { errorType, detail });

      if (errorType === 'webglcontextlost') {
        logDiagnostic('WEBGL_CONTEXT_LOST_TRANSIENT', { message: 'WebGL context temporarily lost for AR' });
        setDiagnosticInfo((prev) => ({
          ...prev,
          lastEvent: 'webglcontextlost (transient - GPU freed for AR)',
        }));
        return;
      }

      // Fatal error (e.g. 404 or corrupted glb)
      setModelError(true);
      setIsModelDownloading(false);
      setIsModelReady(false);
      setIsArLaunching(false);
      arLaunchPendingRef.current = false;
      setDiagnosticInfo((prev) => ({
        ...prev,
        lastEvent: `model_error: ${errorType || 'unknown'}`,
      }));
    };

    const handleModelLoad = () => {
      setIsModelDownloading(false);
      setIsModelReady(true);
      setModelError(false);
      const now = performance.now();
      const totalMs = modelLoadStartTimeRef.current ? now - modelLoadStartTimeRef.current : 0;
      const downloadMs =
        downloadFinishedTimeRef.current && modelLoadStartTimeRef.current
          ? downloadFinishedTimeRef.current - modelLoadStartTimeRef.current
          : totalMs;
      const parsingMs = totalMs - downloadMs;
      console.log(
        `[Zaqoota 3D Performance] Model ready: Total ${totalMs.toFixed(0)}ms (Download: ${downloadMs.toFixed(
          0
        )}ms, GPU/Parsing: ${Math.max(0, parsingMs).toFixed(0)}ms)`
      );

      logDiagnostic('MODEL_LOADED', {
        totalMs,
        downloadMs,
        parsingMs,
        canActivateAR: el.canActivateAR,
        arMode: el.arMode,
      });

      setDiagnosticInfo((prev) => ({
        ...prev,
        loaded: true,
        canActivateAR: Boolean(el.canActivateAR),
        isConnected: Boolean(el.isConnected),
        arMode: String(el.arMode || 'ready'),
        lastEvent: `model_loaded in ${totalMs.toFixed(0)}ms`,
      }));

      // If user tapped "View on your table" while the model was still downloading
      if (arLaunchPendingRef.current) {
        arLaunchPendingRef.current = false;
        activateArDirectly();
      }
    };

    el.addEventListener('ar-status', handleArStatus);
    el.addEventListener('progress', handleModelProgress);
    el.addEventListener('error', handleModelError);
    el.addEventListener('load', handleModelLoad);

    return () => {
      el.removeEventListener('ar-status', handleArStatus);
      el.removeEventListener('progress', handleModelProgress);
      el.removeEventListener('error', handleModelError);
      el.removeEventListener('load', handleModelLoad);
    };
  }, [has3D, code, tableId, item.id, modelRetryKey, activateArDirectly, failArLaunch, logDiagnostic]);

  // Action A: "View on your table" launches camera AR
  // Fully decoupled from inline 3D display state
  const handleLaunchAr = useCallback(() => {
    if (!has3D || modelError) {
      logDiagnostic('AR_TAP_BLOCKED', { has3D, modelError });
      return;
    }

    if (isArLaunching) {
      logDiagnostic('AR_TAP_IGNORED', { reason: 'already_launching' });
      return;
    }

    const viewer = modelViewerRef.current;
    const isLoaded = Boolean(viewer?.loaded);
    const canActivate = Boolean(viewer?.canActivateAR);
    const isConnected = Boolean(viewer?.isConnected);

    logDiagnostic('AR_TAP_LAUNCH', {
      viewMode,
      isModelReady,
      loaded: isLoaded,
      canActivateAR: canActivate,
      isConnected,
    });

    if (isLoaded && !canActivate) {
      setArUnsupported(true);
      logDiagnostic('AR_UNSUPPORTED', { loaded: isLoaded, isConnected });
      setIsArLaunching(false);
      arLaunchPendingRef.current = false;
      return;
    }

    arLaunchStartTimeRef.current = performance.now();
    arFailureLoggedRef.current = false;
    setIsArLaunching(true);

    setDiagnosticInfo((prev) => ({
      ...prev,
      isArLaunching: true,
      lastEvent: `AR button tapped (ready=${isModelReady}, loaded=${isLoaded})`,
    }));

    // Fallback safety timeout (Requirement 9): Only as fallback if browser/OS never sends lifecycle event
    if (arLaunchTimeoutRef.current) {
      clearTimeout(arLaunchTimeoutRef.current);
    }
    arLaunchTimeoutRef.current = setTimeout(() => {
      arLaunchTimeoutRef.current = null;
      logDiagnostic('AR_TIMEOUT_FALLBACK', { message: 'Restoring launch state after timeout' });
      setIsArLaunching(false);
      arLaunchPendingRef.current = false;
      setDiagnosticInfo((prev) => ({
        ...prev,
        isArLaunching: false,
        lastEvent: 'AR timeout fallback reset (4.5s)',
      }));
    }, 4500);

    if (!viewer) {
      setIsArLaunching(false);
      return;
    }

    // Always invoke activateAR synchronously inside user gesture!
    activateArDirectly();
  }, [has3D, modelError, isArLaunching, viewMode, isModelReady, activateArDirectly, logDiagnostic]);

  // Action B: "View in 3D" always opens inline interactive 3D viewer
  const handleStart3D = useCallback(() => {
    if (!has3D || modelError) return;
    logDiagnostic('SWITCH_TO_3D', { previousMode: viewMode });
    setViewMode('3d');
    setDiagnosticInfo((prev) => ({ ...prev, lastEvent: 'switch_to_3d' }));
  }, [has3D, modelError, viewMode, logDiagnostic]);

  // Retry only the failed 3D viewer instance; keep the dish, gallery, and AR setup intact.
  const handleRetryModel = useCallback(() => {
    if (!has3D) return;
    logDiagnostic('MODEL_RETRY', { attempt: modelRetryKey + 1 });
    modelLoadStartTimeRef.current = performance.now();
    downloadFinishedTimeRef.current = 0;
    setModelError(false);
    setIsModelReady(false);
    setIsModelDownloading(true);
    setModelRetryKey((current) => current + 1);
  }, [has3D, modelRetryKey, logDiagnostic]);

  // Action C: "Back to photos" switches back to photo gallery
  const handleBackToPhotos = useCallback(() => {
    logDiagnostic('SWITCH_TO_PHOTOS', { previousMode: viewMode });
    setViewMode('photos');
    setDiagnosticInfo((prev) => ({ ...prev, lastEvent: 'switch_to_photos' }));
  }, [viewMode, logDiagnostic]);

  const currentPhoto = allPhotos[activePhotoIndex] || allPhotos[0];

  const formattedPrice =
    typeof item.price === 'number'
      ? `${currency}${item.price.toFixed(2)}`
      : `${currency}${item.price}`;

  return (
    <div className="min-h-screen bg-[#F6F7F5] flex flex-col pb-12">
      {/* Top Nav Bar */}
      <nav aria-label="Dish navigation" className="sticky top-0 z-40 bg-[#FFFFFF] border-b border-[#E3E6E3] px-4 py-2.5">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <button
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] -ml-2 px-3 rounded-full flex items-center gap-2 text-[#1C2526] font-semibold text-sm hover:bg-[#F6F7F5] transition-colors cursor-pointer"
            aria-label="Back to menu"
          >
            <ArrowLeft className="w-5 h-5 text-[#1C2526]" />
            <span>Menu</span>
          </button>

          <div className="flex items-center gap-2">
            {/* STEP 2: On-device diagnostic HUD toggle for real Android test verification */}
            <button
              type="button"
              onClick={() => setDiagnosticInfo((prev) => ({ ...prev, showHud: !prev.showHud }))}
              className={`text-[11px] font-mono px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                diagnosticInfo.showHud
                  ? 'bg-[#1C2526] text-[#FFFFFF] border-[#1C2526]'
                  : 'bg-[#F6F7F5] text-[#6B7678] border-[#E3E6E3] hover:text-[#1C2526]'
              }`}
              title="Toggle AR Diagnostics"
            >
              🐞 AR Debug
            </button>

            {tableId && (
              <span className="text-xs font-semibold text-[#6B7678] bg-[#F6F7F5] border border-[#E3E6E3] px-3 py-1 rounded-full">
                Table {tableId}
              </span>
            )}
          </div>
        </div>
      </nav>

      {/* STEP 2: Development Diagnostic Overlay HUD for Android testing without Chrome devtools */}
      {diagnosticInfo.showHud && (
        <aside
          aria-label="AR Diagnostics HUD"
          className="sticky top-14 z-50 max-w-md mx-auto w-full px-4 -mb-1 pt-1"
        >
          <div className="bg-[#1C2526]/95 backdrop-blur-md text-white text-[11px] font-mono p-3 rounded-2xl shadow-xl border border-white/10 space-y-1">
            <div className="flex items-center justify-between pb-1 border-b border-white/10">
              <span className="font-bold text-[#C8372D]">Android AR Diagnostics</span>
              <span className="text-[10px] text-white/60">Live Device State</span>
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 pt-1 text-[10.5px]">
              <div>View Mode: <strong className="text-emerald-400">{viewMode}</strong></div>
              <div>Model Ready: <strong className={isModelReady ? 'text-emerald-400' : 'text-amber-400'}>{isModelReady ? 'YES' : 'NO'}</strong></div>
              <div>Viewer Loaded: <strong className={diagnosticInfo.loaded ? 'text-emerald-400' : 'text-amber-400'}>{diagnosticInfo.loaded ? 'YES' : 'NO'}</strong></div>
              <div>canActivateAR: <strong className={diagnosticInfo.canActivateAR ? 'text-emerald-400' : 'text-rose-400'}>{diagnosticInfo.canActivateAR ? 'YES' : 'NO'}</strong></div>
              <div>AR Launching: <strong className={isArLaunching ? 'text-amber-400' : 'text-white/80'}>{isArLaunching ? 'YES' : 'NO'}</strong></div>
              <div>Model Error: <strong className={modelError ? 'text-rose-400 font-bold' : 'text-emerald-400'}>{modelError ? 'TRUE' : 'FALSE'}</strong></div>
              <div>AR Mode: <span className="text-sky-300">{diagnosticInfo.arMode}</span></div>
              <div>AR Status: <span className="text-sky-300">{diagnosticInfo.arStatus}</span></div>
            </div>
            <div className="pt-1 text-[10px] text-white/70 truncate">
              Last Event: <span className="text-amber-300">{diagnosticInfo.lastEvent}</span>
            </div>
            <div className="flex items-center justify-between pt-1 text-[10px]">
              <span className="text-white/60">Tap to Launch: {diagnosticInfo.launchLatencyMs}ms</span>
              <button
                type="button"
                onClick={() => {
                  setIsArLaunching(false);
                  setModelError(false);
                  arLaunchPendingRef.current = false;
                  setDiagnosticInfo((prev) => ({ ...prev, lastEvent: 'manual_reset', isArLaunching: false }));
                }}
                className="bg-white/20 hover:bg-white/30 text-white px-2 py-0.5 rounded cursor-pointer active:scale-95 text-[10px]"
              >
                Reset State
              </button>
            </div>
          </div>
        </aside>
      )}

      <main className="max-w-md mx-auto w-full flex-1 px-4 pt-4 flex flex-col">
        {/* Visual Showcase: Swipeable 2D Photo Gallery & Stable 3D Model */}
        <section
          aria-label="Dish visual preview"
          className="relative w-full aspect-square max-h-[380px] bg-[#FFFFFF] rounded-3xl border border-[#E3E6E3] overflow-hidden shadow-xs flex items-center justify-center mb-5 select-none"
        >
          {/* Layer 1: Persistent 3D Model Viewer (mounted whenever has3D is true) */}
          {has3D && (
            <div
              className="absolute inset-0 w-full h-full"
              style={{
                pointerEvents: viewMode === '3d' ? 'auto' : 'none',
                opacity: viewMode === '3d' ? 1 : 0,
                zIndex: viewMode === '3d' ? 20 : 0,
              }}
              aria-hidden={viewMode !== '3d'}
            >
              {viewMode === '3d' && modelError && (
                <div role="alert" className="absolute inset-0 z-30 bg-white flex flex-col items-center justify-center text-center p-6">
                  <p className="text-sm font-semibold text-[#1C2526]">We couldn’t load this 3D model.</p>
                  <p className="text-xs text-[#6B7678] mt-2">Check your connection and try again.</p>
                  <button type="button" onClick={handleRetryModel} className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#C8372D] text-white font-semibold">Try again</button>
                  <button type="button" onClick={handleBackToPhotos} className="mt-2 min-h-[44px] px-5 rounded-xl text-[#1C2526] font-semibold">Back to photos</button>
                </div>
              )}

              {/* Spinner: ONLY while user is viewing 3D AND model is downloading AND no error */}
              {viewMode === '3d' && isModelDownloading && !isModelReady && !modelError && (
                <div className="absolute inset-0 bg-[#FFFFFF]/90 z-20 flex flex-col items-center justify-center text-center p-4 pointer-events-none">
                  <div className="w-8 h-8 border-3 border-[#C8372D] border-t-transparent rounded-full animate-spin mb-2" />
                  <p className="text-xs font-semibold text-[#1C2526]">Loading 3D model...</p>
                </div>
              )}

              <model-viewer
                key={modelRetryKey}
                ref={(el: any) => {
                  modelViewerRef.current = el;
                }}
                src={glbUrl!}
                {...(usdzUrl ? { 'ios-src': usdzUrl } : {})}
                alt={item.name}
                ar
                ar-modes="webxr scene-viewer quick-look"
                loading="eager"
                reveal="auto"
                camera-controls
                auto-rotate
                shadow-intensity="1"
                exposure="1"
                touch-action="pan-y"
                style={{
                  width: '100%',
                  height: '100%',
                  backgroundColor: '#FFFFFF',
                  pointerEvents: viewMode === '3d' ? 'auto' : 'none',
                }}
              >
                {/* Slotted AR button supported natively by Google model-viewer */}
                <button
                  slot="ar-button"
                  type="button"
                  onClick={handleLaunchAr}
                  className="absolute bottom-3 right-3 bg-[#C8372D] hover:bg-[#B22E25] active:scale-95 text-[#FFFFFF] text-xs font-bold px-3 py-2 rounded-full shadow-md flex items-center gap-1.5 cursor-pointer z-20"
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>View on your table</span>
                </button>
              </model-viewer>

              <div className="absolute top-3 left-3 bg-[#1C2526]/85 backdrop-blur-xs text-[#FFFFFF] text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 pointer-events-none z-20">
                <Rotate3d className="w-3.5 h-3.5 text-[#C8372D]" />
                <span>Drag to rotate</span>
              </div>

              {/* Requirement 4: Prominent "Back to photos" control when viewing inline 3D */}
              <button
                type="button"
                onClick={handleBackToPhotos}
                className="absolute top-3 right-3 bg-[#FFFFFF]/95 hover:bg-[#FFFFFF] text-[#1C2526] text-xs font-bold px-3.5 py-1.5 rounded-full shadow-md flex items-center gap-1.5 cursor-pointer transition-colors z-30 backdrop-blur-xs border border-[#E3E6E3] active:scale-95"
                aria-label="Back to photos"
              >
                <Images className="w-3.5 h-3.5 text-[#C8372D]" />
                <span>Back to photos</span>
              </button>
            </div>
          )}

          {/* Layer 2: 2D Photo Gallery State (Swipeable) */}
          <div
            className="w-full h-full relative group overflow-hidden"
            style={{
              pointerEvents: viewMode === 'photos' ? 'auto' : 'none',
              opacity: viewMode === 'photos' ? 1 : 0,
              zIndex: viewMode === 'photos' ? 20 : 0,
            }}
            onTouchStart={viewMode === 'photos' ? handleTouchStart : undefined}
            onTouchEnd={viewMode === 'photos' ? handleTouchEnd : undefined}
            aria-hidden={viewMode !== 'photos'}
          >
            {allPhotos.length > 0 && currentPhoto ? (
              <div className="w-full h-full relative flex items-center justify-center bg-[#F6F7F5]">
                <img
                  key={currentPhoto.id}
                  src={currentPhoto.url}
                  alt={`${item.name} photo ${activePhotoIndex + 1}`}
                  onError={() => {
                    handlePhotoError(currentPhoto.id);
                  }}
                  className="w-full h-full object-cover transition-opacity duration-200"
                />

                {/* Top Badges: Photo Counter & Cover tag */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
                  {currentPhoto.isCover ? (
                    <span className="bg-[#1C2526]/75 backdrop-blur-xs text-[#FFFFFF] text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                      Cover Photo
                    </span>
                  ) : (
                    <span />
                  )}

                  {allPhotos.length > 1 && (
                    <div className="bg-[#1C2526]/75 backdrop-blur-xs text-[#FFFFFF] text-[11px] font-semibold px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1.5">
                      <Images className="w-3 h-3 text-white/80" />
                      <span>
                        {activePhotoIndex + 1} / {allPhotos.length}
                      </span>
                    </div>
                  )}
                </div>

                {/* Navigation Arrows (if > 1 photo) */}
                {allPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePrevPhoto();
                      }}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#FFFFFF]/85 hover:bg-[#FFFFFF] text-[#1C2526] shadow-md flex items-center justify-center transition-all opacity-80 hover:opacity-100 cursor-pointer z-10"
                      aria-label="Previous photo"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNextPhoto();
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#FFFFFF]/85 hover:bg-[#FFFFFF] text-[#1C2526] shadow-md flex items-center justify-center transition-all opacity-80 hover:opacity-100 cursor-pointer z-10"
                      aria-label="Next photo"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>

                    {/* Dots Indicator */}
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1C2526]/60 backdrop-blur-xs z-10 pointer-events-auto">
                      {allPhotos.map((p, idx) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setActivePhotoIndex(idx)}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            idx === activePhotoIndex
                              ? 'w-5 bg-[#C8372D]'
                              : 'w-1.5 bg-[#FFFFFF]/70 hover:bg-[#FFFFFF]'
                          }`}
                          aria-label={`Go to photo ${idx + 1}`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[#6B7678] bg-[#F6F7F5] p-6 text-center">
                <ImageOff className="w-12 h-12 stroke-[1.5] text-[#6B7678]/60 mb-2" />
                <p className="text-sm font-medium">No photo available</p>
              </div>
            )}

            {/* Requirement 3: "View in 3D" is visible and clickable in photos mode */}
            {has3D && viewMode === 'photos' && (
              <button
                type="button"
                onClick={modelError ? handleRetryModel : handleStart3D}
                className={`absolute ${
                  allPhotos.length > 1 ? 'bottom-10' : 'bottom-4'
                } left-1/2 -translate-x-1/2 bg-[#1C2526] hover:bg-[#1C2526]/90 text-[#FFFFFF] font-bold text-xs px-4 py-2 rounded-full shadow-lg flex items-center gap-2 cursor-pointer transition-transform active:scale-95 z-30`}
                aria-label={modelError ? 'Retry 3D model' : 'View in 3D'}
              >
                <Rotate3d className="w-3.5 h-3.5 text-[#C8372D]" />
                <span>{modelError ? 'Retry 3D model' : 'View in 3D'}</span>
              </button>
            )}
          </div>
        </section>

        {/* Dish Title & Price */}
        <section aria-label="Dish details" className="bg-[#FFFFFF] rounded-2xl border border-[#E3E6E3] p-5 mb-5 shadow-xs">
          <div className="flex items-start justify-between gap-4 mb-2">
            <h1 className="text-2xl font-extrabold text-[#1C2526] font-heading leading-tight">
              {item.name}
            </h1>
            <span className="text-2xl font-extrabold text-[#C8372D] font-heading whitespace-nowrap">
              {formattedPrice}
            </span>
          </div>

          {item.description ? (
            <p className="text-sm text-[#6B7678] leading-relaxed mt-3">
              {item.description}
            </p>
          ) : (
            <p className="text-sm text-[#6B7678] italic mt-3">
              Freshly prepared with quality local ingredients.
            </p>
          )}

          {has3D && (
            <div className="mt-4 pt-4 border-t border-[#E3E6E3] flex items-center gap-2 text-xs text-[#6B7678]">
              <Sparkles className="w-4 h-4 text-[#C8372D] shrink-0" />
              <span>{code.toLowerCase() === 'demo' && glbUrl?.includes('/Models/Avocado/') ? 'Demo / placeholder 3D model: avocado sample. It does not represent this dish or its serving size.' : code.toLowerCase() === 'demo' && glbUrl?.includes('/Models/WaterBottle/') ? 'Demo / placeholder 3D model: water bottle sample. It does not represent this drink.' : '3D model preview only. Appearance and scale may differ from the dish served.'}</span>
            </div>
          )}
        </section>

        {/* AR Notice for unsupported devices */}
        {arUnsupported && (
          <div className="mb-4 bg-[#FFFFFF] border border-[#E3E6E3] rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-[#6B7678]">
            <AlertCircle className="w-4 h-4 text-[#C8372D] shrink-0 mt-0.5" />
            <p>
              Augmented Reality is not supported on this device or browser. You can still view, pinch, and rotate the 3D model preview above.
            </p>
          </div>
        )}

        {/* Action Button: Only when 3D is available */}
        {/* Requirement A & C: Always launches camera AR regardless of whether photos or 3D are displayed */}
        {has3D ? (
          <div className="mt-auto pt-2">
            <button
              type="button"
              onClick={handleLaunchAr}
              disabled={isArLaunching || modelError}
              className={`w-full min-h-[52px] bg-[#C8372D] hover:bg-[#B22E25] active:scale-[0.99] text-[#FFFFFF] font-bold text-base rounded-2xl shadow-[0_4px_14px_rgba(200,55,45,0.35)] flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                isArLaunching ? 'opacity-85 cursor-wait' : ''
              }`}
            >
              {isArLaunching ? (
                <>
                  <div className="w-5 h-5 border-2 border-[#FFFFFF] border-t-transparent rounded-full animate-spin" />
                  <span>Opening Camera AR...</span>
                </>
              ) : (
                <>
                  <Box className="w-5 h-5" />
                  <span>View on your table</span>
                </>
              )}
            </button>
            <p className="text-center text-xs text-[#6B7678] mt-2">
              Preview this 3D model on your table using your phone camera
            </p>
          </div>
        ) : (
          <div className="mt-auto pt-2 bg-[#FFFFFF] border border-[#E3E6E3] rounded-2xl p-4 flex items-center gap-3 text-xs text-[#6B7678]">
            <Info className="w-5 h-5 text-[#6B7678] shrink-0" />
            <span>3D model is currently being prepared for this dish. Enjoy the photo preview!</span>
          </div>
        )}
      </main>
    </div>
  );
};
