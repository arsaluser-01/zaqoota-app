import { Dish3DBranding, isDish3DBrandingVisible } from './Dish3DBranding';
import { DishGalleryEmpty, type DishGalleryStatus } from './DishGalleryEmpty';
import { menuTextAttributes } from '../lib/menuLanguage';
import { ingredientEntries } from '../lib/ingredients';
import { formatPrice } from '../lib/currency';
import { DisplayOfferPrice, OfferBadge } from './MenuOffers';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { MenuItem, MenuItemPhoto, type Restaurant } from '../types/menu';
import {
  getLogoUrl,
  getPosterUrl,
  logEvent,
  logEngagement,
  fetchPublicGalleryPhotos,
} from '../lib/supabase';
import { observeVisibleOnce } from '../lib/visibleExposure';
import { useModelDelivery } from '../lib/useModelDelivery';
import { createArLaunchGuard } from '../lib/arLaunchGuard';
import { arAccessDeniedGuidance, isArAccessDenied } from '../lib/arPermissionRecovery';
import { allowArDiagnostics, alertVisibility, safeArErrorName } from '../lib/arDiagnostics';
import { modelReadinessTiming, ModelReadinessTiming } from '../lib/modelTimings';
import {
  Box,
  Rotate3d,
  Sparkles,
  Info,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Images,
  ShoppingBag,
  Plus,
  Minus,
  X,
  Clock,
  Utensils,
  Leaf,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

interface DishDetailsProps {
  item: MenuItem;
  code: string;
  tableId: string | null;
  onClose: () => void;
  cartQuantity?: number;
  onAddToCart?: (item: MenuItem, qty?: number) => void;
  onUpdateCartQuantity?: (id: string | number, qty: number) => void;
  recommendations?: React.ReactNode;
  reportAction?: React.ReactNode;
  restaurantBranding?: Pick<Restaurant, 'name' | 'logo_path' | 'branding_mode'>;
}

export const DishDetails: React.FC<DishDetailsProps> = ({
  item,
  code,
  tableId,
  onClose,
  cartQuantity = 0,
  onAddToCart,
  onUpdateCartQuantity,
  recommendations,
  reportAction,
  restaurantBranding,
}) => {
  const [localQty, setLocalQty] = useState(1);
  const isSelected = cartQuantity > 0;
  const ingredients = ingredientEntries(item.ingredients);
  // Requirement 1 & 6: Explicit display mode and cleanly separated states
  const [viewMode, setViewMode] = useState<'photos' | '3d'>('photos');
  const [isModelReady, setIsModelReady] = useState(false);
  const [isModelDownloading, setIsModelDownloading] = useState(false);
  const [modelError, setModelError] = useState(false);
  const [modelRetryKey, setModelRetryKey] = useState(0);
  const [arUnsupported, setArUnsupported] = useState(false);
  const [isArLaunching, setIsArLaunching] = useState(false);
  const [arLaunchFailed, setArLaunchFailed] = useState(false);
  const [arAccessDenied, setArAccessDenied] = useState(false);
  const [readinessTiming, setReadinessTiming] = useState<ModelReadinessTiming | null>(null);
  const showTimings = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('diagnostics') === '1';

  // WebXR capability state
  const [webxrSupported, setWebxrSupported] = useState<boolean | null>(null);

  // Gallery state
  const [galleryPhotos, setGalleryPhotos] = useState<MenuItemPhoto[]>([]);
  const [galleryStatus, setGalleryStatus] = useState<DishGalleryStatus>('loading');
  const [galleryRetry, setGalleryRetry] = useState(0);
  const visualPreviewRef = useRef<HTMLElement>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Set<string | number>>(new Set());
  const touchStartXRef = useRef<number | null>(null);
  const lastRefreshTimeRef = useRef<number>(0);

  const modelViewerRef = useRef<any>(null);
  const viewerWrapperRef = useRef<HTMLDivElement>(null);
  const explicitlyOpened3D=useRef(false), logged3D=useRef(false);
  const photoLayerRef = useRef<HTMLDivElement>(null);
  const arLaunchPendingRef = useRef<boolean>(false);
  const arLaunchGuard = useRef(createArLaunchGuard());
  const hasLoggedArStartRef = useRef<boolean>(false);
  const arLaunchTimeoutRef = useRef<any>(null);
  const arSessionActiveRef = useRef<boolean>(false);
  const arFailureLoggedRef = useRef<boolean>(false);
  const arAttemptRef = useRef<number | null>(null);
  const arAlertRef = useRef<HTMLDivElement>(null);
  const diagnosticStartRef = useRef(performance.now());
  const debugAr = allowArDiagnostics(import.meta.env.DEV, import.meta.env.VITE_SUPABASE_URL, typeof window === 'undefined' ? '' : window.location.search);
  const traceAr = useCallback((event: string, category?: string) => {
    if (!debugAr) return;
    // All arguments at call sites are fixed categories, never arbitrary error messages.
    console.info('[Daavaro AR trace]', JSON.stringify({
      ms: Math.round(performance.now() - diagnosticStartRef.current), event,
      attempt: arAttemptRef.current, visibility: document.visibilityState,
      pending: arLaunchPendingRef.current, sessionActive: arSessionActiveRef.current,
      guardActive: arLaunchGuard.current.isBusy(), ...alertVisibility(arAlertRef.current), category,
    }));
  }, [debugAr]);
  const traceArRef = useRef(traceAr);
  traceArRef.current = traceAr;
  useEffect(() => {
    if (!arLaunchFailed) return;
    traceAr('feedback-rendered', arAccessDenied ? 'permission' : 'generic');
    const report = () => traceAr('feedback-viewport');
    window.addEventListener('resize', report);
    return () => window.removeEventListener('resize', report);
  }, [arLaunchFailed, arAccessDenied, traceAr]);

  // Performance telemetry refs
  const modelLoadStartTimeRef = useRef<number>(0);
  const arLaunchStartTimeRef = useRef<number>(0);

  // Targeted diagnostic logging (no credentials)
  const logDiagnostic = useCallback(
    (event: string, payload?: Record<string, any>) => {
      if (!import.meta.env.DEV) return;
      const viewer = modelViewerRef.current;
      const safePayload = Object.fromEntries(Object.entries(payload ?? {}).filter(([key, value]) =>
        !/error|url|src|detail/i.test(key) && (value == null || typeof value === 'boolean' || typeof value === 'number' ||
          (typeof value === 'string' && !value.includes('http')))));
      const diagData = {
        viewMode,
        isModelReady,
        isArLaunching,
        modelError,
        viewerLoaded: viewer?.loaded,
        viewerCanActivateAR: viewer?.canActivateAR,
        viewerIsConnected: viewer?.isConnected,
        viewerArMode: viewer?.arMode,
        ...safePayload,
      };
      console.log(`[Daavaro Diagnostic] [${event}]`, diagData);
    },
    [viewMode, isModelReady, isArLaunching, modelError]
  );

  // Stable ref to latest logDiagnostic so mount-only effects never re-run
  const logDiagnosticRef = useRef(logDiagnostic);
  useEffect(() => {
    logDiagnosticRef.current = logDiagnostic;
  });

  // Check WebXR capability once when the dish details open.
  useEffect(() => {
    let isMounted = true;
    if (typeof navigator !== 'undefined' && (navigator as any).xr?.isSessionSupported) {
      (navigator as any).xr
        .isSessionSupported('immersive-ar')
        .then((supported: boolean) => {
          if (isMounted) {
            setWebxrSupported(Boolean(supported));
            logDiagnosticRef.current('WEBXR_CHECK', { supported: Boolean(supported) });
          }
        })
        .catch((err: any) => {
          if (isMounted) {
            const errMsg = err?.message || String(err);
            // On probe error, default to WebXR + Quick Look without marking unsupported
            setWebxrSupported(null);
            logDiagnosticRef.current('WEBXR_CHECK_ERROR', { error: errMsg });
          }
        });
    } else {
      setWebxrSupported(false);
      logDiagnosticRef.current('WEBXR_CHECK_UNAVAILABLE', {
        hasXr: Boolean(typeof navigator !== 'undefined' && (navigator as any).xr),
      });
    }
    return () => {
      isMounted = false;
    };
  }, []);

  // Capability-gated AR modes:
  // - WebXR + Quick Look when supported or if check errors/probes
  // - Scene Viewer + Quick Look only when WebXR is confirmed unavailable or API absent
  const effectiveArModes = useMemo(() => {
    if (webxrSupported === false) {
      return 'scene-viewer quick-look';
    }
    return 'webxr quick-look';
  }, [webxrSupported]);

  // Keep the cover photo from the public posters bucket
  const posterUrl = getPosterUrl(item.poster_path);
  const has3D = Boolean(item.glb_path);
  const modelDelivery = useModelDelivery(code, item.id, has3D, item.glb_path, item.usdz_path,
    () => arSessionActiveRef.current || arLaunchPendingRef.current);
  const glbUrl = modelDelivery.urls?.glbUrl ?? null;
  const usdzUrl = modelDelivery.urls?.usdzUrl ?? null;
  useEffect(() => {
    if (modelDelivery.error) {
      setModelError(true);
      setIsModelDownloading(false);
      setIsModelReady(false);
    }
  }, [modelDelivery.error]);

  // Initialize download timer when 3D model URL is present
  useEffect(() => {
    if (glbUrl) {
      setReadinessTiming(null);
      modelLoadStartTimeRef.current = performance.now();
      setIsModelDownloading(true);
      setIsModelReady(false);
      logDiagnosticRef.current('INIT_3D', { glbPresent: true, usdzPresent: Boolean(usdzUrl) });
    }
  }, [glbUrl, usdzUrl]);

  // Resume only after a real visibility transition or a restored page, not a focus event.
  // Preserves viewMode without altering it; unlocks AR launch state and clears fallback timers
  useEffect(() => {
    const handleBrowserResume = (eventName: string) => {
      traceArRef.current('browser-resume', eventName);
      const viewer = modelViewerRef.current;
      logDiagnosticRef.current('BROWSER_RESUME', {
        eventName,
        visibility: document.visibilityState,
        viewerLoaded: viewer?.loaded,
        canActivateAR: viewer?.canActivateAR,
      });

      // Android permission UI can hide/restore the page before activateAR rejects.
      // It is not an exited AR session: preserve the attempt and its timeout so
      // the pending rejection can display guidance. Native external AR still resets.
      if (arLaunchPendingRef.current && !arSessionActiveRef.current &&
          viewer?.getAttribute('ar-modes')?.split(/\s+/).includes('webxr')) return;

      arLaunchGuard.current.reset();
      setIsArLaunching(false);
      arLaunchPendingRef.current = false;
      arSessionActiveRef.current = false;
      // Keep failure guidance until an explicit retry or successful session.

      // Crucial root cause fix: If model is loaded in memory, ensure modelError is NOT true
      if (viewer?.loaded) {
        setModelError(false);
        setIsModelReady(true);
        setIsModelDownloading(false);
      }

      if (arLaunchTimeoutRef.current) {
        clearTimeout(arLaunchTimeoutRef.current);
        arLaunchTimeoutRef.current = null;
      }

      // If Scene Viewer fallback hash was appended, clean it up without reload
      if (window.location.hash.includes('model-viewer-no-ar-fallback')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    };

    let wasHidden = document.visibilityState === 'hidden';
    const handleVisibilityChange = () => {
      traceArRef.current('visibility-change');
      logDiagnosticRef.current('VISIBILITY_CHANGE', { state: document.visibilityState });
      if (document.visibilityState === 'hidden') wasHidden = true;
      else if (wasHidden) {
        wasHidden = false;
        handleBrowserResume('visibilitychange:visible');
      }
    };

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) handleBrowserResume('pageshow');
    };

    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      arLaunchGuard.current.reset();
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (arLaunchTimeoutRef.current) {
        clearTimeout(arLaunchTimeoutRef.current);
      }
    };
  }, []);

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
      setGalleryStatus('ready');
      return;
    }

    setGalleryStatus('loading');
    void fetchPublicGalleryPhotos(code, item.id).then(({ photos, error }) => {
      if (!isMounted) return;
      if (error) {
        setGalleryStatus('error');
        return;
      }
      setGalleryPhotos(photos);
      setGalleryStatus('ready');
    }).catch(() => {
      if (isMounted) setGalleryStatus('error');
    });

    return () => {
      isMounted = false;
    };
  }, [code, item.id, item.photos, galleryRetry]);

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

  // Helper to format structured error details for diagnostics without [object Object]
  const formatErrorDetails = (error?: unknown): { text: string; details: any } => {
    if (error === undefined || error === null) {
      return { text: '', details: undefined };
    }
    if (typeof error === 'string') {
      return { text: error, details: error };
    }
    if (
      error instanceof Error ||
      (typeof error === 'object' && error !== null && 'name' in error && 'message' in error)
    ) {
      const errorObj: Record<string, any> = {
        name: String((error as any).name || 'Error'),
        message: String((error as any).message || ''),
      };
      if ('code' in (error as any)) errorObj.code = (error as any).code;
      for (const key of Object.keys(error as object)) {
        if (!(key in errorObj)) {
          errorObj[key] = (error as any)[key];
        }
      }
      const text = errorObj.message ? `${errorObj.name}: ${errorObj.message}` : errorObj.name;
      return { text, details: errorObj };
    }
    if (typeof error === 'object') {
      try {
        const seen = new WeakSet();
        const serialized = JSON.stringify(error, (_key, val) => {
          if (typeof val === 'object' && val !== null) {
            if (seen.has(val)) return '[Circular]';
            seen.add(val);
          }
          return val;
        });
        const parsed = JSON.parse(serialized);
        const text =
          typeof (error as any).message === 'string'
            ? (error as any).message
            : serialized !== '{}'
            ? serialized
            : typeof (error as any).toString === 'function' && (error as any).toString() !== '[object Object]'
            ? (error as any).toString()
            : JSON.stringify(error);
        return { text, details: parsed };
      } catch {
        return { text: String(error), details: { raw: String(error) } };
      }
    }
    return { text: String(error), details: error };
  };

  const failArLaunch = useCallback((reason: string, error?: unknown) => {
    traceArRef.current('launch-failed', isArAccessDenied(error) ? 'permission' : reason === 'AR_LAUNCH_TIMEOUT' ? 'timeout' : 'generic');
    arLaunchGuard.current.reset();
    if (arLaunchTimeoutRef.current) {
      clearTimeout(arLaunchTimeoutRef.current);
      arLaunchTimeoutRef.current = null;
    }
    setIsArLaunching(false);
    arLaunchPendingRef.current = false;
    arSessionActiveRef.current = false;
    setArLaunchFailed(true);
    setArAccessDenied(isArAccessDenied(error));
    if (!arFailureLoggedRef.current) {
      arFailureLoggedRef.current = true;
      logEvent(code, 'ar_failed', tableId, item.id);
    }
    const { text: errorText, details: errorDetails } = formatErrorDetails(error);
    logDiagnostic(reason, { error: errorDetails, errorText: errorText || undefined });
  }, [code, tableId, item.id, logDiagnostic]);

  // Activate AR directly using supported Google model-viewer API
  const activateArDirectly = useCallback((attempt: number) => {
    const viewer = modelViewerRef.current;
    if (!viewer) {
      arLaunchGuard.current.reset();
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

        const activationResult = (viewer as any).activateAR();
        traceArRef.current('activateAR-invoked');
        if (activationResult && typeof activationResult.then === 'function') {
          Promise.resolve(activationResult).catch((err) => {
            traceArRef.current('activateAR-rejected', safeArErrorName(err));
            if (arLaunchGuard.current.isCurrent(attempt)) failArLaunch('ACTIVATE_AR_REJECTED', err);
          });
        }
      } catch (err) {
        failArLaunch('ACTIVATE_AR_EXCEPTION', err);
      }
    } else {
      arLaunchGuard.current.reset();
      logDiagnostic('ACTIVATE_AR_UNSUPPORTED', { error: 'viewer.activateAR is not a function' });
      setArUnsupported(true);
      setIsArLaunching(false);
      arLaunchPendingRef.current = false;
    }
  }, [failArLaunch, logDiagnostic]);

  // Event handlers permanently attached to the stable <model-viewer>
  useEffect(() => {
    if (!glbUrl) return;

    const el = modelViewerRef.current;
    if (!el) return;

    // Check if element was already loaded in memory
    if (el.loaded) {
      setIsModelReady(true);
      setIsModelDownloading(false);
      setModelError(false);
      logDiagnostic('MODEL_ALREADY_LOADED', { loaded: true, canActivateAR: el.canActivateAR });
    }

    const handleArStatus = (event: any) => {
      const status = event?.detail?.status;
      traceArRef.current('ar-status', ['session-started', 'object-placed', 'not-presenting', 'failed'].includes(status) ? status : 'other');
      logDiagnostic('AR_STATUS_EVENT', { status });

      if (status === 'session-started') {
        if (arLaunchTimeoutRef.current) { clearTimeout(arLaunchTimeoutRef.current); arLaunchTimeoutRef.current = null; }
        setIsArLaunching(false);
        arLaunchPendingRef.current = false;
        arSessionActiveRef.current = true;
        setArLaunchFailed(false);
        if (!hasLoggedArStartRef.current) {
          hasLoggedArStartRef.current = true;
          logEvent(code, 'ar_start', tableId, item.id);
        }
      } else if (status === 'object-placed') {
        if (arLaunchStartTimeRef.current) {
          const elapsed = performance.now() - arLaunchStartTimeRef.current;
          console.log(
            `[Daavaro AR Performance] Dish placed on surface in ${elapsed.toFixed(0)}ms (surface plane tracking acquired)`
          );
        }
      } else if (status === 'not-presenting') {
        // model-viewer cleans up a denied request before rejecting activateAR().
        // Keep this attempt current so its rejection can show permission guidance.
        if (arLaunchPendingRef.current && !arSessionActiveRef.current) return;
        arLaunchGuard.current.reset();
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
        failArLaunch('AR_FAILED', event?.detail);
      }
    };

    // A context loss during AR handoff can recover when the browser resumes. Outside AR,
    // model-viewer may retain a stale loaded flag, so require an explicit viewer retry.
    // Other model errors use the normal failure path below.
    const handleModelError = (event: any) => {
      const detail = event?.detail;
      const errorType = detail?.type;
      logDiagnostic('MODEL_ERROR_EVENT', { errorType });

      if (errorType === 'webglcontextlost') {
        const duringArSession = arLaunchGuard.current.isBusy() || arSessionActiveRef.current;
        if (duringArSession) {
          // Keep the existing recovery behavior for a context loss caused by AR handoff.
          logDiagnostic('WEBGL_CONTEXT_LOST_TRANSIENT', { message: 'WebGL context temporarily lost during AR' });
        } else {
          // A lost context outside AR leaves model-viewer's loaded flag stale. Surface the existing
          // in-page Retry action so a fresh viewer/context can be created without reloading the site.
          logDiagnostic('WEBGL_CONTEXT_LOST_RECOVERY_REQUIRED', {
            message: 'WebGL context lost outside AR; viewer retry required',
          });
          setModelError(true);
          setIsModelDownloading(false);
          setIsModelReady(false);
          arLaunchPendingRef.current = false;
        }
        return;
      }

      // Fatal error (e.g. 404 or corrupted glb)
      arLaunchGuard.current.reset();
      setModelError(true);
      setIsModelDownloading(false);
      setIsModelReady(false);
      setIsArLaunching(false);
      arLaunchPendingRef.current = false;
    };

    const handleModelLoad = () => {
      setIsModelDownloading(false);
      setIsModelReady(true);
      setModelError(false);
      const now = performance.now();
      setReadinessTiming(modelReadinessTiming(performance.getEntriesByName(glbUrl!, 'resource') as PerformanceResourceTiming[], now));
      const totalMs = modelLoadStartTimeRef.current ? now - modelLoadStartTimeRef.current : 0;
      // Readiness includes transfer, decoding and rendering; progress is not network timing.
      performance.measure('zaqoota-model-ready', { start: modelLoadStartTimeRef.current || now, end: now });

      logDiagnostic('MODEL_LOADED', {
        totalMs,
        canActivateAR: el.canActivateAR,
        arMode: el.arMode,
      });
    };

    el.addEventListener('ar-status', handleArStatus);
    el.addEventListener('error', handleModelError);
    el.addEventListener('load', handleModelLoad);

    return () => {
      el.removeEventListener('ar-status', handleArStatus);
      el.removeEventListener('error', handleModelError);
      el.removeEventListener('load', handleModelLoad);
    };
  }, [glbUrl, code, tableId, item.id, modelRetryKey, failArLaunch, logDiagnostic]);

  // Action A: "View on your table" launches camera AR
  // Fully decoupled from inline 3D display state
  const handleLaunchAr = useCallback(() => {
    if (arLaunchGuard.current.isBusy()) return;
    if (!modelDelivery.isFresh()) {
      setModelError(false);
      void modelDelivery.refresh();
      return; // A later explicit tap launches AR after authorization/loading.
    }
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

    // Prevent AR activation until both viewer.loaded and isModelReady are true
    if (!isLoaded || !isModelReady) {
      logDiagnostic('AR_TAP_PREPARING', { isLoaded, isModelReady });
      return;
    }

    logDiagnostic('AR_TAP_LAUNCH', {
      viewMode,
      isModelReady,
      loaded: isLoaded,
      canActivateAR: canActivate,
      isConnected,
    });

    if (!canActivate) {
      setArUnsupported(true);
      logDiagnostic('AR_UNSUPPORTED', { loaded: isLoaded, isConnected });
      setIsArLaunching(false);
      arLaunchPendingRef.current = false;
      return;
    }

    const attempt = arLaunchGuard.current.begin();
    if (attempt === null) return;
    arAttemptRef.current = attempt;
    traceArRef.current('attempt-created');
    arLaunchPendingRef.current = true;
    arLaunchStartTimeRef.current = performance.now();
    arFailureLoggedRef.current = false;
    setIsArLaunching(true);
    setArUnsupported(false);
    setArLaunchFailed(false);
    setArAccessDenied(false);

    // Requirement: Make viewer visible and hide photos layer synchronously before activateAR within same tap gesture
    if (viewMode === 'photos') {
      if (viewerWrapperRef.current) {
        viewerWrapperRef.current.style.opacity = '1';
        viewerWrapperRef.current.style.zIndex = '20';
        viewerWrapperRef.current.style.pointerEvents = 'auto';
        viewerWrapperRef.current.removeAttribute('aria-hidden');
      }
      if (photoLayerRef.current) {
        photoLayerRef.current.style.opacity = '0';
        photoLayerRef.current.style.zIndex = '0';
        photoLayerRef.current.style.pointerEvents = 'none';
        photoLayerRef.current.setAttribute('aria-hidden', 'true');
      }
      if (viewer) {
        viewer.style.pointerEvents = 'auto';
      }
      setViewMode('3d');
    }

    // Fallback safety timeout (Requirement 9): Only as fallback if browser/OS never sends lifecycle event
    if (arLaunchTimeoutRef.current) {
      clearTimeout(arLaunchTimeoutRef.current);
    }
    arLaunchTimeoutRef.current = setTimeout(() => {
      arLaunchTimeoutRef.current = null;
      logDiagnostic('AR_TIMEOUT_FALLBACK', { message: 'Restoring launch state after timeout' });
      if (arLaunchGuard.current.isCurrent(attempt)) failArLaunch('AR_LAUNCH_TIMEOUT');
    }, 15000);

    if (!viewer) {
      arLaunchGuard.current.reset();
      setIsArLaunching(false);
      return;
    }

    // Always invoke activateAR synchronously inside user gesture!
    activateArDirectly(attempt);
  }, [modelDelivery, has3D, modelError, isArLaunching, isModelReady, viewMode, activateArDirectly, failArLaunch, logDiagnostic]);

  // Action B: "View in 3D" always opens inline interactive 3D viewer
  const handleStart3D = useCallback(() => {
    if (!has3D || modelError) return;
    explicitlyOpened3D.current=true;
    logDiagnostic('SWITCH_TO_3D', { previousMode: viewMode });
    setViewMode('3d');
  }, [has3D, modelError, viewMode, logDiagnostic]);

  useEffect(()=>{
    if(!explicitlyOpened3D.current||logged3D.current||viewMode!=='3d'||!isModelReady||modelError||!glbUrl||!viewerWrapperRef.current)return;
    return observeVisibleOnce(viewerWrapperRef.current,()=>{if(logged3D.current)return;logged3D.current=true;void logEngagement(code,'inline_3d_view',item.id)});
  },[viewMode,isModelReady,modelError,glbUrl,code,item.id]);

  // Retry only the failed 3D viewer instance; keep the dish, gallery, and AR setup intact.
  const handleRetryModel = useCallback(() => {
    if (!has3D) return;
    arLaunchGuard.current.reset();
    arLaunchPendingRef.current = false;
    arSessionActiveRef.current = false;
    setIsArLaunching(false);
    setArLaunchFailed(false);
    logDiagnostic('MODEL_RETRY', { attempt: modelRetryKey + 1 });
    modelLoadStartTimeRef.current = performance.now();
    setModelError(false);
    setIsModelReady(false);
    setIsModelDownloading(true);
    setModelRetryKey((current) => current + 1);
    void modelDelivery.refresh();
  }, [has3D, modelRetryKey, logDiagnostic, modelDelivery.refresh]);

  // Action C: "Back to photos" switches back to photo gallery
  const handleBackToPhotos = useCallback(() => {
    logDiagnostic('SWITCH_TO_PHOTOS', { previousMode: viewMode });
    setViewMode('photos');
  }, [viewMode, logDiagnostic]);

  const currentPhoto = allPhotos[activePhotoIndex] || allPhotos[0];


  return (
    <div className="max-h-[calc(100dvh-2rem)] flex flex-col transition-colors">
      <header className="shrink-0 border-b border-paper-border dark:border-night-border px-4 sm:px-6 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-olive-deep dark:text-brass-light">Dish details</span>

          <div className="flex items-center gap-2">
            {tableId && (
              <span className="text-xs font-semibold text-olive-deep dark:text-brass-light bg-olive-deep/10 dark:bg-olive-deep/40 border border-brass/30 px-3 py-1 rounded-full">
                Table {tableId}
              </span>
            )}

            {/* Light / Dark Theme Toggle */}
            <ThemeToggle />
            <button
              type="button"
              data-dialog-close
              onClick={onClose}
              aria-label="Close dish details"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-olive-deep dark:text-brass-light hover:bg-paper-subtle dark:hover:bg-night-subtle focus-visible:outline-2 focus-visible:outline-brass cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {/* Visual Showcase: Swipeable 2D Photo Gallery & Stable 3D Model */}
          <div className="min-w-0 md:sticky md:top-0">
          <section
            ref={visualPreviewRef}
            tabIndex={-1}
            aria-label="Dish visual preview"
            className="relative w-full aspect-square max-h-[380px] bg-paper-card dark:bg-night-panel rounded-3xl border border-paper-border dark:border-night-border overflow-hidden shadow-xs flex items-center justify-center select-none"
          >
            {/* Layer 1: Persistent 3D Model Viewer (mounted whenever has3D is true) */}
            {has3D && (
              <div
                ref={viewerWrapperRef}
                className="absolute inset-0 w-full h-full"
                style={{
                  pointerEvents: viewMode === '3d' ? 'auto' : 'none',
                  opacity: viewMode === '3d' ? 1 : 0,
                  zIndex: viewMode === '3d' ? 20 : 0,
                }}
                aria-hidden={viewMode !== '3d'}
              >
                {viewMode === '3d' && modelError && (
                  <div role="alert" className="absolute inset-0 z-30 bg-paper-card dark:bg-night-panel flex flex-col items-center justify-center text-center p-6">
                    <p className="text-sm font-semibold text-ink dark:text-cream">We couldn’t load this 3D model.</p>
                    <p className="text-xs text-ink-muted dark:text-cream-muted mt-2">Check your connection and try again.</p>
                    <button type="button" onClick={handleRetryModel} className="mt-4 min-h-[44px] px-5 rounded-xl bg-olive-deep dark:bg-brass text-paper-base dark:text-night-base font-semibold border border-brass/50">Try again</button>
                    <button type="button" onClick={handleBackToPhotos} className="mt-2 min-h-[44px] px-5 rounded-xl text-olive-deep dark:text-brass-light font-semibold">Back to photos</button>
                  </div>
                )}

                {/* Spinner: ONLY while user is viewing 3D AND model is downloading AND no error */}
                {viewMode === '3d' && (isModelDownloading || modelDelivery.loading) && !isModelReady && !modelError && (
                  <div className="absolute inset-0 bg-paper-card/90 dark:bg-night-panel/90 z-20 flex flex-col items-center justify-center text-center p-4 pointer-events-none">
                    <div className="w-8 h-8 border-3 border-brass border-t-transparent rounded-full animate-spin mb-2" />
                    <p className="text-xs font-semibold text-olive-deep dark:text-brass-light">Loading 3D model...</p>
                  </div>
                )}

                {glbUrl && <model-viewer
                  key={`${modelRetryKey}:${glbUrl}`}
                  ref={(el: any) => {
                    modelViewerRef.current = el;
                  }}
                  src={glbUrl!}
                  {...(usdzUrl ? { 'ios-src': usdzUrl } : {})}
                  alt={item.name}
                  className="dish-model-viewer"
                  ar
                  ar-modes={effectiveArModes}
                  loading="eager"
                  reveal="auto"
                  camera-controls
                  shadow-intensity="1"
                  exposure="1"
                  touch-action="pan-y"
                  style={{
                    width: '100%',
                    height: '100%',
                    backgroundColor: 'transparent',
                    pointerEvents: viewMode === '3d' ? 'auto' : 'none',
                  }}
                >
                  {/* No native launcher: the bottom button exclusively owns activation. */}
                  <span slot="ar-button" hidden aria-hidden="true" />
                </model-viewer>}

                <div className="absolute top-3 left-3 bg-[#182019]/85 backdrop-blur-xs text-brass-light border border-brass/40 text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 pointer-events-none z-20">
                  <Rotate3d className="w-3.5 h-3.5 text-brass" />
                  <span>Drag to rotate</span>
                </div>

                {/* Requirement 4: Prominent "Back to photos" control when viewing inline 3D */}
                <button
                  type="button"
                  onClick={handleBackToPhotos}
                  className="absolute top-3 right-3 bg-paper-card/95 hover:bg-paper-card dark:bg-night-card/95 dark:hover:bg-night-card text-olive-deep dark:text-brass-light text-xs font-bold px-3.5 py-1.5 rounded-full shadow-md flex items-center gap-1.5 cursor-pointer transition-colors z-30 backdrop-blur-xs border border-paper-border dark:border-brass/40 active:scale-95"
                  aria-label="Back to photos"
                >
                  <Images className="w-3.5 h-3.5 text-brass" />
                  <span>Back to photos</span>
                </button>
              </div>
            )}

            {/* Layer 2: 2D Photo Gallery State (Swipeable) */}
            <div
              ref={photoLayerRef}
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
                <div className="w-full h-full relative flex items-center justify-center bg-paper-subtle dark:bg-night-subtle">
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
                      <span className="bg-[#182019]/80 backdrop-blur-xs text-brass-light border border-brass/40 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                        Cover Photo
                      </span>
                    ) : (
                      <span />
                    )}

                    {allPhotos.length > 1 && (
                      <div className="bg-[#182019]/80 backdrop-blur-xs text-paper-base border border-brass/40 text-[11px] font-semibold px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1.5">
                        <Images className="w-3 h-3 text-brass" />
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
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-paper-base/90 hover:bg-paper-card dark:bg-[#182019]/90 dark:hover:bg-[#182019] text-olive-deep dark:text-brass-light border border-paper-border dark:border-night-border shadow-md flex items-center justify-center transition-all opacity-85 hover:opacity-100 cursor-pointer z-10"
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
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-paper-base/90 hover:bg-paper-card dark:bg-[#182019]/90 dark:hover:bg-[#182019] text-olive-deep dark:text-brass-light border border-paper-border dark:border-night-border shadow-md flex items-center justify-center transition-all opacity-85 hover:opacity-100 cursor-pointer z-10"
                        aria-label="Next photo"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>

                      {/* Dots Indicator */}
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#182019]/70 border border-brass/30 backdrop-blur-xs z-10 pointer-events-auto">
                        {allPhotos.map((p, idx) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setActivePhotoIndex(idx)}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              idx === activePhotoIndex
                                ? 'w-5 bg-brass'
                                : 'w-1.5 bg-paper-base/60 hover:bg-paper-base'
                            }`}
                            aria-label={`Go to photo ${idx + 1}`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <DishGalleryEmpty status={galleryStatus} onRetry={() => {
                  visualPreviewRef.current?.focus({ preventScroll: true });
                  setGalleryRetry(value => value + 1);
                }} />
              )}

              {/* Requirement 3: "View in 3D" is visible and clickable in photos mode */}
              {has3D && viewMode === 'photos' && (
                <button
                  type="button"
                  onClick={modelError ? handleRetryModel : handleStart3D}
                  className={`absolute ${
                    allPhotos.length > 1 ? 'bottom-10' : 'bottom-4'
                  } left-1/2 -translate-x-1/2 bg-olive-deep hover:bg-olive-rich text-paper-base border border-brass/60 font-bold text-xs px-4 py-2 rounded-full shadow-lg flex items-center gap-2 cursor-pointer transition-transform active:scale-95 z-30`}
                  aria-label={modelError ? 'Retry 3D model' : 'View in 3D'}
                >
                  <Rotate3d className="w-3.5 h-3.5 text-brass" />
                  <span>{modelError ? 'Retry 3D model' : 'View in 3D'}</span>
                </button>
              )}
            </div>
          </section>
          {restaurantBranding && has3D && isDish3DBrandingVisible(viewMode, isModelReady, glbUrl, modelError) && (
            <Dish3DBranding
              restaurantName={restaurantBranding.name}
              logoUrl={getLogoUrl(restaurantBranding.logo_path)}
              brandingMode={restaurantBranding.branding_mode}
            />
          )}
          </div>

          {/* Dish Title & Price */}
          <div className="min-w-0">
            <section aria-label="Dish details" className="bg-paper-card dark:bg-night-panel rounded-2xl border border-paper-border dark:border-night-border p-5 mb-5 shadow-xs transition-colors">
              <div className="flex flex-col gap-2 mb-2">
                <h2 id="dish-details-title" className="text-xl sm:text-2xl font-extrabold text-ink dark:text-cream font-heading leading-tight break-words">
                  <bdi {...menuTextAttributes(item.name, item.name_ur)}>{item.name}</bdi>
                </h2>
                <span className="text-lg sm:text-xl font-extrabold text-brass-deep dark:text-brass font-heading">
                  <DisplayOfferPrice price={Number(item.price)} offer={item.offer} /> <OfferBadge title={item.offer?.title} />
                </span>
              </div>

              {item.description ? (
                <p className="text-sm text-ink-muted dark:text-cream-muted leading-relaxed mt-3">
                  <bdi {...menuTextAttributes(item.description, item.description_ur)}>{item.description}</bdi>
                </p>
              ) : (
                <p className="text-sm text-ink-muted dark:text-cream-muted italic mt-3">
                  Freshly prepared with quality local ingredients.
                </p>
              )}

              {/* Dish Specs: Portion Size & Prep Time */}
              {(item.portion_size || item.preparation_time_minutes) && (
                <div className="flex items-center gap-2 flex-wrap mt-3 pt-3 border-t border-paper-border dark:border-night-border">
                  {item.portion_size && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-paper-subtle dark:bg-night-subtle text-olive-deep dark:text-brass-light text-xs font-semibold border border-paper-border dark:border-night-border">
                      <Utensils className="w-3.5 h-3.5 text-brass" />
                      <span>{item.portion_size}</span>
                    </div>
                  )}
                  {typeof item.preparation_time_minutes === 'number' && item.preparation_time_minutes > 0 && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-paper-subtle dark:bg-night-subtle text-olive-deep dark:text-brass-light text-xs font-semibold border border-paper-border dark:border-night-border">
                      <Clock className="w-3.5 h-3.5 text-brass" />
                      <span>~{item.preparation_time_minutes} mins prep</span>
                    </div>
                  )}
                </div>
              )}

              {/* Ingredients list */}
              {ingredients.length > 0 && (
                <div className="mt-3 pt-3 border-t border-paper-border dark:border-night-border">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-ink dark:text-cream mb-1 font-heading">
                    <Leaf className="w-3.5 h-3.5 text-brass" />
                    <span>Ingredients</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-ink-muted dark:text-cream-muted leading-relaxed break-words">
                    {ingredients.map((ingredient, index) => <li key={index}>{ingredient}</li>)}
                  </ul>
                </div>
              )}

              {has3D && (
                <div className="mt-4 pt-4 border-t border-paper-border dark:border-night-border flex items-center gap-2 text-xs text-ink-muted dark:text-cream-muted">
                  <Sparkles className="w-4 h-4 text-brass shrink-0" />
                  <span>{code.toLowerCase() === 'demo' && glbUrl?.includes('/Models/Avocado/') ? 'Demo / placeholder 3D model: avocado sample. It does not represent this dish or its serving size.' : code.toLowerCase() === 'demo' && glbUrl?.includes('/Models/WaterBottle/') ? 'Demo / placeholder 3D model: water bottle sample. It does not represent this drink.' : '3D model preview only. Appearance and scale may differ from the dish served.'}</span>
                </div>
              )}
            </section>

            {/* Local Order Selection Control (Requirement 3: Clearly local-only, no backend writes) */}
            {onAddToCart && onUpdateCartQuantity && (
              <section
                aria-label="Local order selection"
                className="bg-paper-card dark:bg-night-panel rounded-2xl border border-paper-border dark:border-night-border p-4 mb-5 shadow-xs transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-brass" />
                    <span className="text-xs font-bold text-ink dark:text-cream font-heading">
                      Local Order Preview
                    </span>
                  </div>
                  {isSelected && (
                    <span className="text-[11px] font-bold text-olive-deep dark:text-brass-light bg-paper-subtle dark:bg-night-subtle px-2 py-0.5 rounded-full border border-brass/40">
                      {cartQuantity} in selection
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  {/* Stepper */}
                  <div className="flex items-center gap-2 bg-paper-subtle dark:bg-night-subtle border border-paper-border dark:border-night-border rounded-xl px-2.5 py-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setLocalQty((prev) => Math.max(1, prev - 1))}
                      disabled={isSelected || localQty <= 1}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-olive-deep dark:text-brass-light hover:bg-[#EAE5DC] dark:hover:bg-night-border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-extrabold text-ink dark:text-cream">
                      {isSelected ? cartQuantity : localQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLocalQty((prev) => prev + 1)}
                      disabled={isSelected}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-olive-deep dark:text-brass-light hover:bg-[#EAE5DC] dark:hover:bg-night-border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Confirm the draft quantity, or cancel the entire dish selection. */}
                  <button
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        onUpdateCartQuantity(item.id, 0);
                        setLocalQty(1);
                        return;
                      }

                      onAddToCart(item, localQty);
                      // Opening options has not added anything yet. Keep the quantity if options are dismissed.
                      if (!item.order_options?.some(group => group.is_available)) setLocalQty(1);
                    }}
                    className="flex-1 min-h-[44px] px-3 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-xs active:scale-[0.99]"
                  >
                    {isSelected ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>
                      {isSelected
                        ? 'Cancel Selection'
                        : `Add to Selection (${formatPrice(localQty * item.price)})`}
                    </span>
                  </button>
                </div>

                {isSelected && (
                  <p className="text-[11px] text-ink-muted dark:text-cream-muted mt-2.5 text-center">
                    Cancel selection to choose a different quantity.
                  </p>
                )}

                <p className="text-[11px] text-ink-muted dark:text-cream-muted mt-2.5 text-center">
                  This only updates your order preview. Nothing is sent from here.
                </p>
              </section>
            )}

            {reportAction && <div className="mb-4">{reportAction}</div>}
            {recommendations && <div className="mb-4">{recommendations}</div>}
            {/* AR Notice for unsupported devices */}
            {arUnsupported && (
              <div className="mb-4 bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-ink-muted dark:text-cream-muted">
                <AlertCircle className="w-4 h-4 text-brass shrink-0 mt-0.5" />
                <p>
                  Augmented Reality is not supported on this device or browser. You can still view, pinch, and rotate the 3D model preview above.
                </p>
              </div>
            )}

            {!has3D && (
              <div className="mt-auto pt-2 bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border rounded-2xl p-4 flex items-center gap-3 text-xs text-ink-muted dark:text-cream-muted">
                <Info className="w-5 h-5 text-brass shrink-0" />
                <span>3D preview is not available for this dish.</span>
              </div>
            )}
                {showTimings && <p className="text-xs mt-2" role="status">
                  Authorization: {modelDelivery.authorizationMs == null ? 'unavailable' : `${modelDelivery.authorizationMs} ms`} ·
                  Download: {readinessTiming ? `${readinessTiming.downloadMs} ms` : 'unavailable'} ·
                  Post-download readiness: {readinessTiming ? `${readinessTiming.postDownloadMs} ms` : 'unavailable'}.
                  Post-download readiness includes decoding and rendering work; cached runs differ from first loads.
                </p>}
          </div>
        </div>
      </div>
      {has3D && (
              <footer aria-label="Table preview action" data-dish-ar-footer className="shrink-0 border-t border-paper-border dark:border-night-border bg-paper-base dark:bg-night-base px-4 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {arLaunchFailed && (
                  <div ref={arAlertRef} role="alert" aria-atomic="true" id="dish-ar-feedback" className="mb-3 rounded-xl border border-brass/60 bg-white dark:bg-night-panel p-3 text-xs leading-relaxed text-olive-deep dark:text-brass-light">
                    <p className="font-semibold mb-1">{arAccessDenied ? 'Camera / AR permission needed' : 'AR could not open'}</p>
                    <p>{arAccessDenied ? arAccessDeniedGuidance : 'Try the table preview again. If Camera or AR was blocked, allow it in Chrome’s Site controls → Permissions. Photos and inline 3D still work.'}</p>
                    <button type="button" onClick={() => window.location.reload()} className="mt-2 min-h-[44px] underline font-semibold">
                      Reload this dish
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  aria-describedby={arLaunchFailed ? 'dish-ar-feedback' : undefined}
                  onClick={modelError ? handleRetryModel : handleLaunchAr}
                  disabled={isArLaunching || modelDelivery.loading || (!modelError && !isModelReady)}
                  className={`w-full min-h-[52px] bg-olive-deep hover:bg-olive-rich active:scale-[0.99] text-paper-base border border-brass/60 font-bold text-base rounded-2xl shadow-[0_4px_16px_rgba(40,54,24,0.35)] dark:shadow-[0_4px_16px_rgba(197,160,89,0.2)] flex items-center justify-center gap-2.5 transition-all ${
                    isArLaunching
                      ? 'opacity-85 cursor-wait'
                      : !isModelReady && !modelError
                      ? 'opacity-80 cursor-wait'
                      : 'cursor-pointer'
                  }`}
                >
                  {modelError ? (
                    <span>Retry 3D access</span>
                  ) : isArLaunching ? (
                    <>
                      <div className="w-5 h-5 border-2 border-paper-base border-t-transparent rounded-full animate-spin" />
                      <span>Opening Camera AR...</span>
                    </>
                  ) : !isModelReady && !modelError ? (
                    <>
                      <div className="w-5 h-5 border-2 border-brass border-t-transparent rounded-full animate-spin" />
                      <span>Preparing 3D…</span>
                    </>
                  ) : (
                    <>
                      <Box className="w-5 h-5 text-brass" />
                      <span>View on your table</span>
                    </>
                  )}
                </button>
                <p className="text-center text-xs text-ink-muted dark:text-cream-muted mt-2">
                  Preview this 3D model on your table using your phone camera
                </p>

              </footer>
      )}
    </div>
  );
};
