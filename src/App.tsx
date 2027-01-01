import { getMenuCopy, MenuLanguageProvider } from './lib/menuCopy';
import { CURRENCY_CODE } from './lib/currency';
import { readGuestLanguage, storeGuestLanguage } from './lib/guestLanguagePreference';
import { readGuestPalette, storeGuestPalette, type GuestPalette } from './lib/guestPalette';
import { pageTitle, parseRoute, type RouteInfo } from './lib/routes';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from 'react';
import { PublicMenuResponse, MenuErrorType, type DishOptionSelections, type MenuItem } from './types/menu';
import { customerSupabase, logEvent, supabase, initialRecoveryRedirect } from './lib/supabase';
import { fetchPricedMenu } from './lib/offersApi';
import { bundleCartItem, snapshotDelay, type OfferSnapshot } from './lib/offers';
import { hasMenuOffers, MenuOffers } from './components/MenuOffers';
import { MenuCategorySection } from './components/MenuCategorySection';
import { Header } from './components/Header';
import { PromotionsBanner } from './components/PromotionsBanner';
import { CategoryBar } from './components/CategoryBar';
import { scrollToMenuElement, useMenuCategoryNavigation, type MenuReadingSection } from './lib/useMenuCategoryNavigation';
import { MenuItemCard } from './components/MenuItemCard';
import { MenuItemGridCard } from './components/MenuItemGridCard';
import { DishDetailsLoader } from './components/DishDetailsLoader';
import { DishDetailsModal } from './components/DishDetailsModal';
import { MenuNotFound } from './components/MenuNotFound';
import { HomeScanner } from './components/HomeScanner';
import { CartDrawer } from './components/CartDrawer';
import type { AcknowledgedTableVisit } from './components/service/CustomerOrderStatus';
import type { TableOrderBatch } from './lib/tableOrders';
import { DishOptionsDialog } from './components/DishOptionsDialog';
import { Recommendations } from './components/Recommendations';
import { recommend, type RecommendationPlan } from './lib/recommendations';
import { fetchMenuRecommendations, shouldLoadMenuRecommendations } from './lib/recommendationApi';
import { localizeMenu, menuTextAttributes, type MenuLanguage } from './lib/menuLanguage';
import { MenuFeedback, useMenuFeedbackAvailability } from './components/MenuFeedback';
import { MenuLoyalty } from './components/MenuLoyalty';
import { CartFloatingBar } from './components/CartFloatingBar';
import { CartItem } from './types/cart';
import { getLocalCart, saveLocalCart, clearLocalCart, localCartScope, removeAcknowledgedCartItems, calculateCartTotals, reconcileLocalCart, applyBundleUpgrade } from './lib/cart';
import { cartLineKey, dishDiscountRule, resolveDishOptionPrice } from './lib/dishOptions';
import { useCustomerFavorites } from './lib/useCustomerFavorites';
import { prepareCustomerReorder } from './lib/customerReorder';
import { Heart, Utensils, LayoutGrid, List } from 'lucide-react';

const LoyaltyStaffPage = lazy(() => import('./components/LoyaltyOperator'));
const AdminPortal = lazy(() => import('./components/admin/AdminPortal'));
const StaffService = lazy(() => import('./components/service/StaffService'));
const CustomerService = lazy(() => import('./components/service/CustomerService'));
const CustomerOrderStatus = lazy(() => import('./components/service/CustomerOrderStatus'));
const OwnerLogin = lazy(() => import('./components/owner/OwnerLogin').then(m => ({ default: m.OwnerLogin })));
const OwnerSignup = lazy(() => import('./components/owner/OwnerSignup').then(m => ({ default: m.OwnerSignup })));
const OwnerDashboard = lazy(() => import('./components/owner/OwnerDashboard').then(m => ({ default: m.OwnerDashboard })));
const ResetPassword = lazy(() => import('./components/owner/ResetPassword').then(m => ({ default: m.ResetPassword })));
const ListingReport = lazy(() => import('./components/ListingReport').then(m => ({ default: m.ListingReport })));
const CustomerAccount = lazy(() => import('./components/CustomerAccount').then(m => ({ default: m.CustomerAccount })));
const PrivacyPage = lazy(() => import('./components/PrivacyPage').then(m => ({ default: m.PrivacyPage })));
const PilotModelPreview = lazy(() => import('./components/PilotModelPreview').then(m => ({ default: m.PilotModelPreview })));

interface NavigationOptions {
  preserveScroll?: boolean;
  replace?: boolean;
  state?: Record<string, unknown>;
}

function parseCurrentRoute(): RouteInfo {
  return parseRoute(window.location.pathname, window.location.search);
}

export default function App() {
  return <Suspense fallback={<p role="status" className="p-6">Loading…</p>}><Application /></Suspense>;
}

function Application() {
  const [route, setRoute] = useState<RouteInfo>(() =>
    initialRecoveryRedirect.requested || initialRecoveryRedirect.error
      ? { type: 'reset', code: '', tableId: null }
      : parseCurrentRoute()
  );
  const [session, setSession] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [recoveryError, setRecoveryError] = useState<string | null>(initialRecoveryRedirect.error);

  // Customer menu states
  const [menuData, setMenuData] = useState<PublicMenuResponse | null>(null);
  const [languageSelection, setLanguageSelection] = useState<{ code: string; language: MenuLanguage }>();
  const menuLanguage = languageSelection?.code === route.code ? languageSelection.language : readGuestLanguage(route.code);
  const translatedMenu = useMemo(() => menuData && localizeMenu(menuData, menuLanguage), [menuData, menuLanguage]);
  const tr = getMenuCopy(menuLanguage);
  const [offersSelected, setOffersSelected] = useState(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [menuResultScope, setMenuResultScope] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<MenuErrorType | null>(null);
  const [activeCategoryId, setActiveCategoryId] = useState<MenuReadingSection>('');
  const [customerSearchQuery, setCustomerSearchQuery] = useState<string>('');
  const [customerUserId, setCustomerUserId] = useState<string | null>(null);
  const { favorites: customerFavorites, message: favoriteSyncError, toggle: handleToggleFavorite } =
    useCustomerFavorites(route.code, customerUserId);
  const [favoritesSelected, setFavoritesSelected] = useState(false);
  const [layoutMode, setLayoutMode] = useState<'list' | 'grid'>('grid');
  const [tableToolbarHost, setTableToolbarHost] = useState<HTMLDivElement | null>(null);
  const [guestPalette, setGuestPalette] = useState<GuestPalette>(readGuestPalette);
  const changeGuestPalette = (palette: GuestPalette) => {
    setGuestPalette(palette);
    storeGuestPalette(palette);
  };
  const cartScope = localCartScope(route.code, route.tableId);
  const cartScopeRef = useRef(cartScope);
  cartScopeRef.current = cartScope;
  // In-memory only: a new scan has no checkout receipt from this tab.
  const [acknowledgedVisit, setAcknowledgedVisit] = useState<(AcknowledgedTableVisit & { scope: string }) | null>(null);
  const [loyaltyAvailability, setLoyaltyAvailability] = useState<{ code: string; available: boolean } | null>(null);
  const [hasSavedBrowseDraft, setHasSavedBrowseDraft] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    route.code ? getLocalCart(route.code, route.tableId) : []
  );
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [optionPicker, setOptionPicker] = useState<{ item: MenuItem; quantity: number } | null>(null);
  useEffect(() => { setIsCartOpen(false); }, [route.type, route.code, route.itemId, route.tableId]);
  useLayoutEffect(() => {
    setOffersSelected(false);
    setActiveCategoryId('');
    setCustomerSearchQuery('');
  }, [route.code]);
  useEffect(() => { setFavoritesSelected(false); }, [route.code, customerUserId]);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [offerSnapshot, setOfferSnapshot] = useState<OfferSnapshot | null>(null);
  const [cartReviewNotice, setCartReviewNotice] = useState('');
  const [reviewingCart, setReviewingCart] = useState(false);
  const [pricesUnverified, setPricesUnverified] = useState(false);
  const [recommendationContext, setRecommendationContext] = useState<{ code: string; plan: RecommendationPlan | null } | null>(null);
  const cartItemsRef = useRef(cartItems);
  cartItemsRef.current = cartItems;
  const menuRequestId = useRef(0);
  const [menuDataCode, setMenuDataCode] = useState('');
  const isCustomerRoute = route.type === 'menu' || route.type === 'dish';
  const feedbackAvailable = useMenuFeedbackAvailability(
    isCustomerRoute && menuData && menuDataCode === route.code && !errorType ? route.code : null,
  );
  const routeCodeRef = useRef(route.code);
  routeCodeRef.current = route.code;
  // Recommendations are only rendered in the dish dialog and cart.
  const wantsRecommendations = shouldLoadMenuRecommendations(route, menuDataCode, isCartOpen, recommendationContext?.code);
  useEffect(() => {
    if (!wantsRecommendations) return;
    let active = true;
    void fetchMenuRecommendations(route.code).then(plan => {
      if (active && plan !== undefined) setRecommendationContext({ code: route.code, plan });
    });
    return () => { active = false; };
  }, [wantsRecommendations, route.code]);

  // Swap drafts before paint, so one table never exposes another table's items.
  useLayoutEffect(() => {
    const saved = route.code ? getLocalCart(route.code, route.tableId) : [];
    cartItemsRef.current = saved;
    setCartItems(saved);
    setHasSavedBrowseDraft(Boolean(route.code && route.tableId && getLocalCart(route.code).length));
    setOptionPicker(null);
    setCartNotice(null);
    setCartReviewNotice('');
    setReviewingCart(false);
    setPricesUnverified(Boolean(route.code && route.code.toLowerCase() !== 'demo'));
  }, [route.code, route.tableId]);

  // Purely local-only Add to Cart handler (no backend writes)
  const handleAddToCart = useCallback(
    (item: MenuItem, qty: number = 1, selections?: DishOptionSelections) => {
      if (!route.code || !menuData) return;
      if (!selections && item.order_options?.some(group => group.is_available)) {
        setOptionPicker({ item, quantity: qty });
        return;
      }
      const currency = CURRENCY_CODE;
      const selected = selections ? resolveDishOptionPrice(
        item.offer?.original ?? item.price, item.order_options ?? [], selections, dishDiscountRule(item.offer, item.price),
      ) : null;
      const activeSelections = selected?.selectedOptions.length ? selections : undefined;
      const lineKey = cartLineKey(item.id, activeSelections);
      const canonicalName = item.name;
      const selectedName = selected?.selectedOptions.map(option => option.choice_name).filter(Boolean).join(', ');
      const displayName = selectedName ? `${canonicalName} · ${selectedName}` : canonicalName;
      const unitPrice = selected?.unitPrice ?? (typeof item.price === 'number' ? item.price : 0);
      const cartOffer = item.offer && selected ? { ...item.offer, original: selected.originalUnitPrice } : item.offer;
      setCartItems((prev) => {
        if (cartScopeRef.current !== cartScope) return prev;
        const existingIdx = prev.findIndex((i) => (i.lineKey ?? String(i.id)) === lineKey);
        let updated: CartItem[];
        if (existingIdx >= 0) {
          updated = prev.map((ci, idx) =>
            idx === existingIdx ? { ...ci, quantity: ci.quantity + qty } : ci
          );
        } else {
          updated = [
            ...prev,
            {
              id: item.id,
              sourceId: item.id,
              lineKey,
              name: displayName,
              price: unitPrice,
              currency,
              poster_path: item.poster_path,
              quantity: qty,
              ...(activeSelections ? { optionSelections: activeSelections, selectedOptions: selected?.selectedOptions } : {}),
              ...(cartOffer ? { offer: cartOffer } : {}),
            },
          ];
        }
        saveLocalCart(route.code, updated, route.tableId);
        cartItemsRef.current = updated;
        return updated;
      });
    },
    [route.code, route.tableId, cartScope, menuData]
  );

  // Purely local-only quantity update handler (no backend writes)
  const handleUpdateCartQuantity = useCallback(
    (id: string | number, newQuantity: number) => {
      if (!route.code) return;
      setCartItems((prev) => {
        if (cartScopeRef.current !== cartScope) return prev;
        let updated: CartItem[];
        if (newQuantity <= 0) {
          updated = prev.filter((i) => (i.lineKey ?? String(i.id)) !== String(id));
        } else {
          updated = prev.map((i) =>
            (i.lineKey ?? String(i.id)) === String(id) ? { ...i, quantity: newQuantity } : i
          );
        }
        saveLocalCart(route.code, updated, route.tableId);
        cartItemsRef.current = updated;
        return updated;
      });
    },
    [route.code, route.tableId, cartScope]
  );

  // Clear local cart
  const handleClearCart = useCallback(() => {
    if (!route.code) return;
    clearLocalCart(route.code, route.tableId);
    if (cartScopeRef.current !== cartScope) return;
    cartItemsRef.current = [];
    setCartItems([]);
    setCartNotice(null);
  }, [route.code, route.tableId, cartScope]);

  // Acknowledge only the submitted quantities, even if the drawer was dismissed.
  const handleAcknowledgeTableOrder = useCallback((submitted: readonly CartItem[], receipt: Pick<TableOrderBatch, 'session_id' | 'id'>) => {
    if (!route.code || !route.tableId) return;
    if (cartScopeRef.current !== cartScope) return;
    if (typeof receipt.session_id === 'string' && receipt.session_id.trim()) {
      const { session_id: sessionId, id } = receipt;
      setAcknowledgedVisit(previous => {
        if (previous?.scope !== cartScope || previous.sessionId !== sessionId) {
          return { scope: cartScope, sessionId, batchIds: [id] };
        }
        return previous.batchIds.includes(id) ? previous : { ...previous, batchIds: [...previous.batchIds, id] };
      });
    }
    const current = cartItemsRef.current;
    const remaining = removeAcknowledgedCartItems(current, submitted);
    if (remaining !== current) {
      saveLocalCart(route.code, remaining, route.tableId);
      cartItemsRef.current = remaining;
      setCartItems(remaining);
    }
  }, [route.code, route.tableId, cartScope]);

  const handleUpgradeBundle = useCallback((bundleId: string) => {
    const bundle = offerSnapshot?.bundles.find(candidate => candidate.id === bundleId);
    if (!route.code || !bundle) {
      setCartNotice('This bundle is no longer available. Check the current menu.');
      return;
    }
    const upgraded = applyBundleUpgrade(cartItemsRef.current, bundleCartItem(bundle), CURRENCY_CODE);
    if (!upgraded) {
      setCartNotice('This bundle no longer matches your selection. Your cart was kept.');
      return;
    }
    cartItemsRef.current = upgraded;
    saveLocalCart(route.code, upgraded, route.tableId);
    setCartItems(upgraded);
    setCartNotice('Bundle applied. Review the updated selection and current prices before ordering.');
  }, [offerSnapshot, route.code, route.tableId]);

  // Compute cart totals (local only)
  const cartTotals = useMemo(() => calculateCartTotals(cartItems), [cartItems]);

  // Map of dish item ID to quantity in local cart
  const cartQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ci of cartItems) {
      map[String(ci.id)] = (map[String(ci.id)] ?? 0) + ci.quantity;
    }
    return map;
  }, [cartItems]);

  const restaurantName = menuDataCode === route.code ? menuData?.restaurant.name : undefined;
  useEffect(() => { document.title = pageTitle(route.type, restaurantName); }, [route.type, restaurantName]);

  // Listen to Supabase Auth state changes and prioritize recovery callbacks over login routing.
  useEffect(() => {
    if (!supabase) {
      setAuthChecking(false);
      return;
    }

    let active = true;
    let authEventSeen = false;
    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active || authEventSeen) return;
      setSession(session);
      setAuthChecking(false);
    }).catch(() => {
      if (active && !authEventSeen) setAuthChecking(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      authEventSeen = true;
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryError(null);
        window.history.replaceState({}, '', '/reset-password');
        setRoute({ type: 'reset', code: '', tableId: null });
      }
      setSession(session);
      setAuthChecking(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!customerSupabase) return;
    let active = true;
    void customerSupabase.auth.getSession().then(({ data: { session } }) => {
      if (active) setCustomerUserId(session?.user.id ?? null);
    });
    const { data: { subscription } } = customerSupabase.auth.onAuthStateChange((_event, session) => {
      if (active) setCustomerUserId(session?.user.id ?? null);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  // Listen to browser forward/back buttons
  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseCurrentRoute());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Safe navigation function
  const navigate = useCallback((url: string, options: NavigationOptions = {}) => {
    const method = options.replace ? 'replaceState' : 'pushState';
    window.history[method](options.state || {}, '', url);
    setRoute(parseCurrentRoute());
    if (!options.preserveScroll) window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const shouldRedirectToOwner = !authChecking && Boolean(session) && (route.type === 'login' || route.type === 'signup');
  useEffect(() => {
    if (shouldRedirectToOwner) navigate('/owner', { replace: true });
  }, [navigate, shouldRedirectToOwner]);

  const openDish = useCallback((itemId: string | number) => {
    const query = route.tableId ? `?t=${encodeURIComponent(route.tableId)}` : '';
    navigate(`/m/${encodeURIComponent(route.code)}/item/${encodeURIComponent(itemId)}${query}`, {
      preserveScroll: true,
      state: { dishModal: true },
    });
  }, [navigate, route.code, route.tableId]);

  const closeDish = useCallback(() => {
    if (window.history.state?.dishModal) {
      window.history.back();
    } else {
      const query = route.tableId ? `?t=${encodeURIComponent(route.tableId)}` : '';
      navigate(`/m/${encodeURIComponent(route.code)}${query}`, { replace: true, preserveScroll: true });
    }
  }, [navigate, route.code, route.tableId]);

  // Logout handler
  const handleLogout = useCallback(async (path: string) => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    navigate(path);
  }, [navigate]);

  // Stable: OwnerDashboard reloads its account whenever this changes.
  const handleOwnerLogout = useCallback(() => void handleLogout('/login'), [handleLogout]);

  // Load customer menu when restaurant code changes
  const loadMenu = useCallback(() => {
    const requestId = ++menuRequestId.current;
    if (!route.code) {
      setMenuData(null);
      setMenuDataCode('');
      setMenuResultScope(null);
      setErrorType(null);
      return;
    }

    setLoading(true);
    setErrorType(null);

    fetchPricedMenu(route.code).then(({ data, errorType, snapshot }) => {
      if (requestId !== menuRequestId.current || cartScopeRef.current !== cartScope) return;
      setMenuResultScope(cartScope);
      setLoading(false);

      if (errorType || !data) {
        setErrorType(errorType || 'not_found');
        setMenuData(null);
      } else {
        const verified = Boolean(snapshot) || route.code.toLowerCase() === 'demo';
        setPricesUnverified(!verified);
        if (verified) {
          const reconciled = reconcileLocalCart(cartItemsRef.current,
            [...data.items, ...(snapshot?.bundles ?? []).map(bundleCartItem)], CURRENCY_CODE);
          cartItemsRef.current = reconciled.items;
          setCartItems(reconciled.items);
          saveLocalCart(route.code, reconciled.items, route.tableId);
          setCartNotice(reconciled.changed
            ? 'Your saved selection was updated to the current menu. Prices or availability may have changed. If a dish needs new options, add it again and choose them.'
            : null);
        } else {
          setCartReviewNotice('Prices could not be verified. Your selection is still here. Try again before ordering.');
        }
        setMenuData(data);
        setOfferSnapshot(snapshot);
        setMenuDataCode(route.code);
        setErrorType(null);
        // Requirement: log 'menu_open' event
        logEvent(route.code, 'menu_open', route.tableId, null);
      }
    });
  }, [route.code, route.tableId, cartScope]);

  const refreshPricing = useCallback(async (scheduled = false, code = route.code): Promise<string | null> => {
    const unavailable = 'Prices and offers could not be verified. Check again before ordering.';
    if (routeCodeRef.current !== code || cartScopeRef.current !== cartScope) return unavailable;
    const requestId = ++menuRequestId.current;
    if (!scheduled) {
      setReviewingCart(true);
      setCartReviewNotice('');
    }
    const { data, snapshot } = await fetchPricedMenu(code);
    if (requestId !== menuRequestId.current || routeCodeRef.current !== code || cartScopeRef.current !== cartScope) return unavailable;
    setReviewingCart(false);
    if (!data || (!snapshot && code.toLowerCase() !== 'demo')) {
      setPricesUnverified(true);
      setOfferSnapshot(null);
      if (data) setMenuData(data);
      else setMenuData(previous => previous && { ...previous, items: previous.items.map(item =>
        item.offer ? { ...item, price: item.offer.original, offer: undefined } : item) });
      setCartReviewNotice('Prices could not be verified. Your selection is still here. Try again before ordering.');
      return unavailable;
    }
    setPricesUnverified(false);
    const hadOffers = cartItemsRef.current.some(item => item.offer);
    const reconciled = reconcileLocalCart(cartItemsRef.current,
      [...data.items, ...(snapshot?.bundles ?? []).map(bundleCartItem)], CURRENCY_CODE);
    cartItemsRef.current = reconciled.items;
    setCartItems(reconciled.items);
    saveLocalCart(route.code, reconciled.items, route.tableId);
    setMenuData(data);
    setOfferSnapshot(snapshot);
    const message = !snapshot && (hadOffers || code.toLowerCase() !== 'demo') ? unavailable
      : reconciled.changed ? 'Prices, availability, or required options changed. Review your cart and add any removed dish again if it’s still available.'
      : 'Selection checked against the current menu.';
    setCartReviewNotice(message);
    if (reconciled.changed) setCartNotice(message);
    return !snapshot || reconciled.changed ? message : null;
  }, [route.code, route.tableId, cartScope]);

  useEffect(() => {
    const pending = window.history.state?.customerReorder;
    if (route.type !== 'menu' || loading || menuResultScope !== cartScope || !menuData ||
      menuDataCode !== route.code || !pending || !Array.isArray(pending.lines)) return;
    window.history.replaceState({}, '', window.location.href);
    const prepared = prepareCustomerReorder(cartItemsRef.current, pending, menuData.items, offerSnapshot, CURRENCY_CODE);
    setCartNotice(prepared.notice);
    setIsCartOpen(true);
    if (prepared.kind !== 'ready') return;
    cartItemsRef.current = prepared.items;
    setCartItems(prepared.items);
    saveLocalCart(route.code, prepared.items, route.tableId);
    void refreshPricing();
  }, [route.type, route.code, route.tableId, cartScope, loading, menuResultScope, menuData, menuDataCode, offerSnapshot, refreshPricing]);

  useEffect(() => {
    const delay = snapshotDelay(offerSnapshot);
    if (loading || reviewingCart || menuResultScope !== cartScope || menuDataCode !== route.code || !isCustomerRoute ||
      delay === null || !Number.isFinite(delay)) return;
    const wait = Math.min(2147483647, Math.max(delay, 100));
    const deadline = Date.now() + wait;
    let requested = false;
    const refresh = () => {
      if (requested) return;
      requested = true;
      void refreshPricing(true);
    };
    const onVisibility = () => { if (!document.hidden && Date.now() >= deadline) refresh(); };
    const timer = window.setTimeout(refresh, wait);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisibility); };
  }, [offerSnapshot, menuDataCode, route.code, isCustomerRoute, cartScope, loading, reviewingCart, menuResultScope, refreshPricing]);

  // A table switch must revalidate that table’s saved draft against the current menu.
  useEffect(() => {
    if (isCustomerRoute) loadMenu();
    return () => { menuRequestId.current += 1; };
  }, [isCustomerRoute, loadMenu]);

  const categoryPlacements = useMemo(() => {
    const byCategory = new Map<string, Set<string>>();
    if (Array.isArray(translatedMenu?.category_placements)) for (const link of translatedMenu.category_placements) {
      if (typeof link?.category_id !== 'string' || typeof link.item_id !== 'string') continue;
      const set = byCategory.get(link.category_id) ?? new Set<string>();
      set.add(link.item_id);
      byCategory.set(link.category_id, set);
    }
    return byCategory;
  }, [translatedMenu]);

  // Group items by category (customer menu) with search filtering
  const categorizedItems = useMemo(() => {
    if (!translatedMenu) return [];
    const query = customerSearchQuery.trim().toLowerCase();
    return translatedMenu.categories
      .map((category) => ({
        category,
        items: translatedMenu.items.filter((item) => {
          const matchesCategory = String(item.category_id) === String(category.id) ||
            (!query && !favoritesSelected && categoryPlacements.get(String(category.id))?.has(String(item.id)));
          if (!matchesCategory) return false;
          if (favoritesSelected && !customerFavorites.includes(String(item.id))) return false;
          if (!query) return true;
          return (
            item.name.toLowerCase().includes(query) ||
            (item.description && item.description.toLowerCase().includes(query))
          );
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [translatedMenu, customerSearchQuery, customerFavorites, favoritesSelected, categoryPlacements]);

  const fullMenuCategories = useMemo(() => {
    if (!translatedMenu) return [];
    const dishCategoryIds = new Set(translatedMenu.items.map(item => String(item.category_id)));
    const itemIds = new Set(translatedMenu.items.map(item => String(item.id)));
    return translatedMenu.categories.filter(category => dishCategoryIds.has(String(category.id)) ||
      [...(categoryPlacements.get(String(category.id)) ?? [])].some(id => itemIds.has(id)));
  }, [translatedMenu, categoryPlacements]);
  const visibleSectionIds = useMemo(() => categorizedItems.map(({ category }) => String(category.id)), [categorizedItems]);
  const hasOffers = hasMenuOffers(offerSnapshot, translatedMenu?.items ?? []);
  const jumpToCategory = useMenuCategoryNavigation(
    cartScope,
    route.type === 'menu' && menuResultScope === cartScope && !loading && !errorType && !customerSearchQuery && !offersSelected && !favoritesSelected,
    visibleSectionIds,
    setActiveCategoryId,
    hasOffers,
  );

  // Selected item for customer dish page
  const selectedItem = useMemo(() => {
    if (!translatedMenu || !route.itemId) return null;
    return (
      translatedMenu.items.find((item) => String(item.id) === String(route.itemId)) ||
      null
    );
  }, [translatedMenu, route.itemId]);

  const handleSelectCategory = (catId: string | number) => {
    setOffersSelected(false);
    setFavoritesSelected(false);
    setCustomerSearchQuery('');
    jumpToCategory(catId);
  };

  const selectMenuView = (view: 'all' | 'favorites' | 'offers') => {
    setOffersSelected(view === 'offers');
    setFavoritesSelected(view === 'favorites');
    setCustomerSearchQuery('');
    if (view === 'all') {
      jumpToCategory('');
      return;
    }
    requestAnimationFrame(() => {
      const menu = document.getElementById('menu-main');
      if (menu) scrollToMenuElement(menu);
    });
  };


  // Password recovery routes directly to a dedicated update form.
  if (route.type === 'privacy') return <PrivacyPage />;
  if (route.type === 'pilot-preview') return <PilotModelPreview />;
  if (route.type === 'customer-account') return <CustomerAccount
    restaurantCode={route.code} table={route.tableId} palette={guestPalette} language={menuLanguage}
    onBack={() => navigate(route.code ? `/m/${encodeURIComponent(route.code)}${route.tableId ? `?t=${encodeURIComponent(route.tableId)}` : ''}` : '/')}
    onReorder={order => navigate(`/m/${encodeURIComponent(route.code)}${route.tableId ? `?t=${encodeURIComponent(route.tableId)}` : ''}`, { state: { customerReorder: order } })}
  />;
  if (route.type === 'reset') {
    return (
      <ResetPassword
        checking={authChecking}
        hasSession={Boolean(session)}
        callbackError={recoveryError}
        onFinish={() => {
          setRecoveryError(null);
          navigate('/login');
        }}
      />
    );
  }

  // 1. Owner Login Route (/login)
  if (route.type === 'login') {
    if (shouldRedirectToOwner) return null;
    return (
      <OwnerLogin
        onSuccess={() => navigate('/owner')}
        onNavigateSignup={() => navigate('/signup')}
        onNavigateHome={() => navigate('/')}
      />
    );
  }

  // 2. Owner Signup Route (/signup)
  if (route.type === 'signup') {
    if (shouldRedirectToOwner) return null;
    return (
      <OwnerSignup
        onSuccess={() => navigate('/owner')}
        onNavigateLogin={() => navigate('/login')}
        onNavigateHome={() => navigate('/')}
      />
    );
  }

  if (route.type === 'admin') return <Suspense fallback={<p role="status">Loading operator portal…</p>}><AdminPortal /></Suspense>;

  if (route.type === 'staff') {
    if (authChecking) return <p role="status" className="p-6">Checking session…</p>;
    if (!session) {
      const inviteHash = window.location.hash;
      if (new URLSearchParams(window.location.search).has('signup')) {
        return <OwnerSignup staff onSuccess={() => navigate('/staff' + inviteHash)}
          onNavigateLogin={() => navigate('/staff' + inviteHash)} onNavigateHome={() => navigate('/')} />;
      }
      return <OwnerLogin staff onSuccess={() => {}} onNavigateSignup={() => navigate('/staff?signup=1' + inviteHash)}
        onNavigateHome={() => navigate('/')} />;
    }
    return <StaffService key={session.user.id} userId={session.user.id} onLogout={() => void handleLogout('/staff')} />;
  }
  if (route.type === 'loyalty-staff') {
    if (authChecking) return <p role="status">Checking session…</p>;
    if (!session) return <OwnerLogin onSuccess={() => {}} onNavigateSignup={() => navigate('/signup')} onNavigateHome={() => navigate('/')} />;
    return <Suspense fallback={<p role="status">Loading loyalty…</p>}><LoyaltyStaffPage key={route.code} code={route.code} /></Suspense>;
  }

  // 3. Protected Owner Dashboard Route (/owner)
  if (route.type === 'owner') {
    if (authChecking) {
      return (
        <div className="min-h-screen bg-paper-base dark:bg-night-base text-ink dark:text-cream flex flex-col items-center justify-center p-4 transition-colors">
          <div className="w-10 h-10 border-3 border-brass border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-sm font-semibold tracking-wide">Checking session...</p>
        </div>
      );
    }

    if (!session) {
      return (
        <OwnerLogin
          onSuccess={() => navigate('/owner')}
          onNavigateSignup={() => navigate('/signup')}
          onNavigateHome={() => navigate('/')}
        />
      );
    }

    return <OwnerDashboard onLogout={handleOwnerLogout} />;
  }

  // 3. Root / home screen
  if (route.type === 'home') {
    return (
      <HomeScanner
        invalidLink={route.invalidLink}
        invalidTable={route.invalidTable}
        onNavigateToCode={(code, table) => {
          const query = table ? `?t=${encodeURIComponent(table)}` : '';
          navigate(`/m/${encodeURIComponent(code)}${query}`);
        }}
        onNavigateToOwner={() => navigate(session ? '/owner' : '/login')}
      />
    );
  }

  // 4. Loading state for customer menu
  if (loading || menuResultScope !== cartScope || (menuData && menuDataCode !== route.code)) {
    return (
      <div className="min-h-screen bg-paper-base dark:bg-night-base text-ink dark:text-cream p-4 transition-colors">
        <p role="status" className="py-3 text-center text-sm font-semibold tracking-wide">{tr("Loading menu...")}</p>
        <div aria-hidden="true" className="menu-container animate-pulse space-y-4">
          <div className="h-40 rounded-3xl bg-olive-deep/85 dark:bg-night-subtle" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => <div key={index} className="h-48 rounded-2xl bg-paper-border dark:bg-night-card" />)}
          </div>
        </div>
      </div>
    );
  }

  // 5. Not found or error state for customer menu
  if (errorType || !menuData || !translatedMenu) {
    return (
      <MenuNotFound
        code={route.code}
        errorType={errorType}
        onRetry={loadMenu}
        onChooseAnother={() => navigate('/')}
      />
    );
  }

  if (route.type === 'dish' && !selectedItem) {
    return (
      <MenuNotFound
        code={route.code}
        errorType="not_found"
        onBackToMenu={closeDish}
      />
    );
  }

  function recommendationSection(title: string, anchors: (string | number)[]) {
    const upgradeMode = title === 'Complete your meal' ? 'replace' : 'add';
    const suggestions = recommend({
      plan: recommendationContext?.code === route.code ? recommendationContext.plan : null,
      items: menuData!.items, categories: menuData!.categories, anchorIds: anchors, cart: cartItems,
      upgradeMode,
      upgrades: (offerSnapshot?.bundles ?? []).flatMap(bundle => {
        // A fixed-size bundle must be reviewed as presented in Offers, not used to replace the diner’s choices.
        if (bundle.contents.some(part => part.size_choice_id)) return [];
        const componentIds = bundle.contents.flatMap(part => part.id ? [part.id] : []);
        return componentIds.length === bundle.contents.length ? [{
          id: bundle.id, name: bundle.title, price: bundle.price,
          savings: Math.round((bundle.separate - bundle.price) * 100) / 100, componentIds,
          contents: bundle.contents.map(part => ({ id: part.id!, name: part.name, quantity: part.quantity })),
        }] : [];
      }),
    });
    return suggestions.length ? <Recommendations title={title} suggestions={suggestions}
      onAdd={handleAddToCart} onUpdate={handleUpdateCartQuantity}
      onChooseUpgrade={bundleId => {
        if (upgradeMode === 'replace') handleUpgradeBundle(bundleId);
        else {
          const bundle = offerSnapshot?.bundles.find(candidate => candidate.id === bundleId);
          if (bundle) handleAddToCart(bundleCartItem(bundle));
        }
      }}
      upgradeMode={upgradeMode} language={menuLanguage} /> : null;
  }

  const layoutControls = (
    <div role="group" aria-label={tr("Menu layout switch")} className="fl-layout-group flex items-center rounded-xl bg-paper-subtle dark:bg-night-subtle">
      {(['list', 'grid'] as const).map(mode => {
        const Icon = mode === 'list' ? List : LayoutGrid;
        return <button key={mode} type="button" onClick={() => setLayoutMode(mode)}
          aria-label={tr(mode === 'grid' ? 'Switch to grid view' : 'Switch to list view')} aria-pressed={layoutMode === mode}
          className={`flex min-h-11 min-w-11 items-center justify-center rounded-lg p-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81] ${layoutMode === mode
            ? 'bg-olive-deep text-paper-base dark:bg-brass dark:text-night-base'
            : 'text-ink-muted hover:text-ink dark:text-cream-muted dark:hover:text-cream'}`}>
          <Icon className="size-3.5" aria-hidden="true" />
        </button>;
      })}
    </div>
  );

  const nextLayout = layoutMode === 'list' ? 'grid' : 'list';
  const mobileLayoutControl = !offersSelected && <button type="button"
    aria-label={tr(nextLayout === 'grid' ? 'Switch to grid view' : 'Switch to list view')}
    onClick={() => setLayoutMode(nextLayout)}
    className="fl-chip grid size-11 place-items-center rounded-xl border border-paper-border bg-paper-subtle text-olive-deep hover:bg-[#EAE5DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:border-night-border dark:bg-night-subtle dark:text-brass-light dark:hover:bg-night-border dark:focus-visible:outline-[#EBCB81]">
    {nextLayout === 'grid' ? <LayoutGrid className="size-4" aria-hidden="true" /> : <List className="size-4" aria-hidden="true" />}
  </button>;

  function renderMenuDish(item: MenuItem) {
    const Card = layoutMode === 'list' ? MenuItemCard : MenuItemGridCard;
    return <Card key={item.id} item={item}
      quantity={item.order_options?.some(group => group.is_available) ? 0 : cartQuantities[String(item.id)] || 0}
      onAddToCart={handleAddToCart} onUpdateQuantity={handleUpdateCartQuantity}
      onClick={() => openDish(item.id)}
      isFavorite={customerFavorites.includes(String(item.id))}
      onToggleFavorite={dish => handleToggleFavorite(dish.id)} />;
  }

  // 7. Main Customer Menu View (/m/:code)
  return (
    <MenuLanguageProvider language={menuLanguage}>
    <div lang={menuLanguage === 'ur' ? 'ur' : 'en'} dir={menuLanguage === 'ur' ? 'rtl' : 'ltr'}
      data-guest-palette={guestPalette} className="guest-menu pb-24 transition-colors">
      {/* Restaurant identity and guest appearance controls. */}
      <Header
        restaurant={menuData.restaurant}
        tableId={route.tableId}
        hasUrdu
        language={menuLanguage}
        guestPalette={guestPalette}
        onGuestPaletteChange={changeGuestPalette}
        onToggleLanguage={() => {
          const nextLanguage = menuLanguage === 'ur' ? 'original' : 'ur';
          storeGuestLanguage(route.code, nextLanguage);
          setLanguageSelection({ code: route.code, language: nextLanguage });
          setCustomerSearchQuery('');
          setOffersSelected(false);
        }}
        onOpenCustomerAccount={() => navigate(`/account?restaurant=${encodeURIComponent(route.code)}${route.tableId ? `&t=${encodeURIComponent(route.tableId)}` : ''}`)}
      />

      {/* Sticky Category Bar with Customer Search and Category Chips */}
      <CategoryBar
        categories={fullMenuCategories}
        language={menuLanguage}
        layoutControls={mobileLayoutControl}
        tableActionsRef={route.tableId && supabase ? setTableToolbarHost : undefined}
        activeCategoryId={activeCategoryId}
        onSelectAll={() => selectMenuView('all')}
        onSelectCategory={handleSelectCategory}
        searchQuery={customerSearchQuery}
        onSearchChange={(query) => { setCustomerSearchQuery(query); setOffersSelected(false); }}
        hasOffers={hasOffers}
        offersSelected={offersSelected}
        onSelectOffers={() => selectMenuView('offers')}
        favoriteCount={customerFavorites.length}
        favoritesSelected={favoritesSelected}
        onSelectFavorites={() => selectMenuView('favorites')}
      />
      {favoriteSyncError && <p role="status" className="menu-container mt-2 rounded-xl border border-brass/40 bg-[#FCF7E8] px-3 py-2 text-xs text-[#6C5424] dark:bg-night-subtle dark:text-brass-light">{favoriteSyncError}</p>}

      {/* Menu Categories and Dishes */}
      <main id="menu-main" className="menu-container pt-3 md:pt-4">
        <div className="fl-guest-grid">
        <div className="fl-visit-rail">
        {route.tableId && supabase && (
          <Suspense fallback={null}>
            <CustomerService key={cartScope} code={route.code} table={route.tableId}
              menuItems={translatedMenu.items} onOpenPaidWater={openDish} toolbarHost={tableToolbarHost}
              orderStatus={route.code.toLowerCase() !== 'demo'
                ? renderToolbar => route.tableId ? <CustomerOrderStatus key={cartScope} code={route.code} table={route.tableId} renderToolbar={renderToolbar}
                  loyaltyAvailable={loyaltyAvailability?.available === true && loyaltyAvailability.code === route.code}
                  acknowledgedVisit={acknowledgedVisit?.scope === cartScope ? acknowledgedVisit : null} /> : null : undefined}
            />
          </Suspense>
        )}
        </div>
        <div className="min-w-0 space-y-3 md:space-y-6">
        {hasSavedBrowseDraft && (
          <p className="rounded-xl border border-[#D9C99F] p-3 text-sm">
            {tr("A saved menu draft is kept separately from this table.")}{' '}
            <a href={`/m/${encodeURIComponent(route.code)}`} className="font-semibold underline underline-offset-2">
              {tr("View saved menu draft")}
            </a>
          </p>
        )}
        {cartNotice && <p role="status" className="rounded-xl border border-amber-400/40 bg-amber-100/70 dark:bg-amber-900/20 p-4 text-sm">{cartNotice}</p>}
        {offersSelected ? (
          <MenuOffers snapshot={offerSnapshot} dishes={translatedMenu?.items ?? menuData.items}
            quantities={cartQuantities} language={menuLanguage}
            onAdd={handleAddToCart} onUpdate={handleUpdateCartQuantity} />
        ) : <>
        {!customerSearchQuery && !favoritesSelected &&
          <PromotionsBanner key={route.code} code={route.code} promotions={menuData.promotions} />
        }
        {/* Responsive Customer Grid / List Switch (Requirement 2) */}
        <div className="hidden items-center justify-between border-b border-paper-border/70 pb-1 text-xs dark:border-night-border/70 sm:flex">
          <span className="text-xs font-semibold text-ink-muted dark:text-cream-muted">
            {customerSearchQuery ? tr("Search results") : favoritesSelected ? tr("Saved dishes") : tr("Menu selection")}
          </span>

          {layoutControls}
        </div>
        {customerSearchQuery && <p className="text-sm font-semibold text-[#526455] dark:text-[#A7B0A7] sm:hidden">{tr("Search results")}</p>}

        {!customerSearchQuery && !favoritesSelected && hasOffers &&
          <MenuOffers snapshot={offerSnapshot} dishes={translatedMenu.items} quantities={cartQuantities} language={menuLanguage}
            onAdd={handleAddToCart} onUpdate={handleUpdateCartQuantity} inMenu={{ layout: layoutMode, renderDish: renderMenuDish }} />
        }

        {favoritesSelected && categorizedItems.length === 0 ? (
          <div className="rounded-2xl border border-paper-border bg-white p-5 text-center text-sm dark:border-night-border dark:bg-night-panel">
            <Heart aria-hidden="true" className="animate-pop mx-auto mb-2 size-8 text-brass" />
            <p className="font-bold">{tr("No saved dishes yet")}</p>
            <p className="mt-1 text-xs text-ink-muted dark:text-cream-muted">{tr("Tap the heart on a dish to save it on this device.")}</p>
          </div>
        ) : customerSearchQuery && categorizedItems.length === 0 ? (
          <div className="text-center py-12 px-4 bg-paper-card dark:bg-night-panel rounded-3xl border border-paper-border dark:border-night-border shadow-xs">
            <Utensils aria-hidden="true" className="animate-pop mx-auto mb-2 size-8 text-brass" />
            <p className="text-base font-bold text-ink dark:text-cream font-heading">{tr("No dishes found")}</p>
            <p className="text-xs text-ink-muted dark:text-cream-muted mt-1.5 max-w-xs mx-auto leading-relaxed">
              {tr('No menu items match “{query}”. Try another term or clear your search.', { query: "\u2068"+customerSearchQuery+"\u2069" })}
            </p>
            <button
              type="button"
              onClick={() => setCustomerSearchQuery('')}
              className="mt-4 px-4 py-2 bg-olive-deep dark:bg-brass text-paper-base dark:text-night-base text-xs font-bold rounded-xl cursor-pointer active:scale-95 transition-all shadow-xs"
            >
              {tr("Clear Search")}
            </button>
          </div>
        ) : (
          categorizedItems.map(({ category, items }) => (
            <MenuCategorySection key={category.id} id={`category-${category.id}`} categoryId={category.id}
              title={<bdi {...menuTextAttributes(category.name, category.name_ur)}>{category.name}</bdi>}
              count={items.length} layout={layoutMode}>
              {items.map(renderMenuDish)}
            </MenuCategorySection>
          ))
        )}
        </>}

        <div className="mx-auto grid max-w-3xl gap-2 empty:hidden sm:has-[>:nth-child(2)]:grid-cols-2">
          <MenuLoyalty key={'rewards' + cartScope} code={route.code} table={route.tableId ?? undefined} onAvailabilityChange={setLoyaltyAvailability} />
          <MenuFeedback key={'feedback' + cartScope} code={route.code} table={route.tableId} available={feedbackAvailable} />
        </div>

        {/* Quiet heritage footer */}
        <footer className="pt-8 text-center text-xs text-ink-muted dark:text-cream-muted space-y-1">
          <div className="flex items-center justify-center gap-1.5 font-medium">
            <Utensils className="w-3.5 h-3.5 text-brass" />
            <span className="capitalize">{menuData.restaurant.name}</span>
          </div>
          {menuData.items.some(item => item.glb_path?.trim()) && <p>{tr("Tap a dish marked 3D to preview it in 3D and Augmented Reality")}</p>}
          <p><a href="/privacy" className="inline-flex min-h-11 items-center px-3 underline underline-offset-2">{tr("Privacy")}</a></p>
        </footer>
        </div>
        </div>
      </main>

      {route.type === 'dish' && selectedItem && (
        <DishDetailsModal onClose={closeDish}>
          <DishDetailsLoader
            key={`${route.code}:${selectedItem.id}`}
            item={selectedItem}
            restaurantBranding={menuData.restaurant}
            code={route.code}
            tableId={route.tableId}
            onClose={closeDish}
            cartQuantity={selectedItem.order_options?.some(group => group.is_available) ? 0 : cartQuantities[String(selectedItem.id)] || 0}
            onAddToCart={handleAddToCart}
            onUpdateCartQuantity={handleUpdateCartQuantity}
            reportAction={<Suspense fallback={null}><ListingReport client={customerSupabase} code={route.code} itemId={String(selectedItem.id)} signedIn={!!customerUserId} onSignIn={() => navigate(`/account?restaurant=${encodeURIComponent(route.code)}${route.tableId ? `&t=${encodeURIComponent(route.tableId)}` : ''}`)} /></Suspense>}
            recommendations={recommendationSection('Goes well with', [selectedItem.id])}
          />
        </DishDetailsModal>
      )}

      {/* Floating Order Selection Indicator */}
      <CartFloatingBar
        totalCount={cartTotals.totalCount}
        totalAmount={cartTotals.totalAmount}
        onOpenCart={() => { setIsCartOpen(true); void refreshPricing(); }}
      />

      <DishOptionsDialog
        item={optionPicker?.item ?? null}
        quantity={optionPicker?.quantity ?? 1}
        onClose={() => setOptionPicker(null)}
        onAdd={(item, selections, quantity) => { handleAddToCart(item, quantity, selections); setOptionPicker(null); }}
      />

      {/* Local Order Selection Modal / Drawer */}
      <CartDrawer
        key={cartScope}
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        tableId={route.tableId}
        onUpdateQuantity={handleUpdateCartQuantity}
        onClearCart={handleClearCart}
        onAcknowledgeTableOrder={handleAcknowledgeTableOrder}
        restaurant={menuData.restaurant.name}
        restaurantCode={route.code}
        cartNotice={cartNotice}
        onRefreshOrder={code => refreshPricing(false, code)}
        reviewing={reviewingCart}
        reviewNotice={cartReviewNotice}
        pricesUnverified={pricesUnverified}
        recommendations={isCartOpen ? recommendationSection('Complete your meal', cartItems.map(item => item.id)) : null}
      />
    </div>
    </MenuLanguageProvider>
  );
}
