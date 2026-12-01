import { CURRENCY_CODE } from './lib/currency';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { PublicMenuResponse, MenuErrorType, type DishOptionSelections, type SelectedDishOption, type MenuItem } from './types/menu';
import { customerSupabase, logEvent, supabase, initialRecoveryRedirect } from './lib/supabase';
import { fetchPricedMenu } from './lib/offersApi';
import { bundleCartItem, snapshotDelay, type OfferSnapshot } from './lib/offers';
import { MenuOffers } from './components/MenuOffers';
import { Header } from './components/Header';
import { PromotionsBanner } from './components/PromotionsBanner';
import { CategoryBar } from './components/CategoryBar';
import { MenuItemCard } from './components/MenuItemCard';
import { MenuItemGridCard } from './components/MenuItemGridCard';
import { DishDetails } from './components/DishDetails';
import { DishDetailsModal } from './components/DishDetailsModal';
import { MenuNotFound } from './components/MenuNotFound';
import { HomeScanner } from './components/HomeScanner';
import { CartDrawer } from './components/CartDrawer';
import { DishOptionsDialog } from './components/DishOptionsDialog';
import { Recommendations } from './components/Recommendations';
import { recommend, type RecommendationPlan } from './lib/recommendations';
import { fetchMenuRecommendations } from './lib/recommendationApi';
import { hasUrduMenuText, localizeMenu, type MenuLanguage } from './lib/menuLanguage';
import { MenuFeedback } from './components/MenuFeedback';
import { MenuLoyalty } from './components/MenuLoyalty';
import { CartFloatingBar } from './components/CartFloatingBar';
import { CartItem } from './types/cart';
import { getLocalCart, saveLocalCart, clearLocalCart, calculateCartTotals, reconcileLocalCart, applyBundleUpgrade } from './lib/cart';
import { cartLineKey, dishDiscountRule, resolveDishOptionPrice } from './lib/dishOptions';
import { getCustomerFavorites, toggleCustomerFavorite } from './lib/customerFavorites';
import { readCustomerFavorites, writeCustomerFavorite } from './lib/customerAccounts';
import { buildCustomerReorder, mergeReorderItems } from './lib/customerReorder';
import { Utensils, LayoutGrid, List } from 'lucide-react';

declare const __STAGING_AUTHZ_DIAGNOSTICS__: boolean;

const LoyaltyStaffPage = lazy(() => import('./components/LoyaltyOperator'));
const AdminPortal = lazy(() => import('./components/admin/AdminPortal'));
const StaffService = lazy(() => import('./components/service/StaffService'));
const CustomerService = lazy(() => import('./components/service/CustomerService'));
const OwnerLogin = lazy(() => import('./components/owner/OwnerLogin').then(m => ({ default: m.OwnerLogin })));
const OwnerSignup = lazy(() => import('./components/owner/OwnerSignup').then(m => ({ default: m.OwnerSignup })));
const OwnerDashboard = lazy(() => import('./components/owner/OwnerDashboard').then(m => ({ default: m.OwnerDashboard })));
const ResetPassword = lazy(() => import('./components/owner/ResetPassword').then(m => ({ default: m.ResetPassword })));
const CustomerAccount = lazy(() => import('./components/CustomerAccount').then(m => ({ default: m.CustomerAccount })));
const PilotModelPreview = lazy(() => import('./components/PilotModelPreview').then(m => ({ default: m.PilotModelPreview })));
const StagingAuthzDiagnostic = __STAGING_AUTHZ_DIAGNOSTICS__
  ? lazy(() => import('./components/qa/StagingAuthzDiagnostic'))
  : () => null;

interface RouteInfo {
  type: 'admin' | 'home' | 'menu' | 'dish' | 'login' | 'signup' | 'owner' | 'reset' | 'pilot-preview' | 'staff' | 'loyalty-staff' | 'customer-account' | 'staging-authz';
  code: string;
  itemId?: string;
  tableId: string | null;
}

interface NavigationOptions {
  preserveScroll?: boolean;
  replace?: boolean;
  state?: Record<string, unknown>;
}

function parseCurrentRoute(): RouteInfo {
  const pathname = window.location.pathname;
  if (__STAGING_AUTHZ_DIAGNOSTICS__ && pathname === '/__qa/staging-authz') return { type: 'staging-authz', code: '', tableId: null };
  if (pathname === '/admin' || pathname === '/admin/') return {type:'admin',code:'',tableId:null};
  if (pathname === '/staff' || pathname === '/staff/') return { type: 'staff', code: '', tableId: null };
  const searchParams = new URLSearchParams(window.location.search);
  const tableId = searchParams.get('t') || searchParams.get('table');
  if (pathname === '/account' || pathname === '/account/') return { type: 'customer-account', code: searchParams.get('restaurant') || '', tableId };
  if (pathname === '/pilot-model-preview') return { type: 'pilot-preview', code: '', tableId: null };

  if (pathname === '/reset-password') {
    return { type: 'reset', code: '', tableId: null };
  }

  if (pathname === '/login') {
    return {
      type: 'login',
      code: '',
      tableId: null,
    };
  }

  if (pathname === '/signup') {
    return {
      type: 'signup',
      code: '',
      tableId: null,
    };
  }

  if (pathname === '/owner') {
    return {
      type: 'owner',
      code: '',
      tableId: null,
    };
  }

  const loyaltyStaffMatch = pathname.match(/^\/loyalty\/staff\/([^/]+)\/?$/);
  if (loyaltyStaffMatch) return { type: 'loyalty-staff', code: decodeURIComponent(loyaltyStaffMatch[1]), tableId: null };

  // Match /m/:code/item/:id
  const dishMatch = pathname.match(/^\/m\/([^/]+)\/item\/([^/]+)/);
  if (dishMatch) {
    return {
      type: 'dish',
      code: decodeURIComponent(dishMatch[1]),
      itemId: decodeURIComponent(dishMatch[2]),
      tableId,
    };
  }

  // Match /m/:code
  const menuMatch = pathname.match(/^\/m\/([^/]+)/);
  if (menuMatch) {
    return {
      type: 'menu',
      code: decodeURIComponent(menuMatch[1]),
      tableId,
    };
  }

  return {
    type: 'home',
    code: '',
    tableId,
  };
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
  const menuLanguage = languageSelection?.code === route.code ? languageSelection.language : 'original';
  const translatedMenu = useMemo(() => menuData && localizeMenu(menuData, menuLanguage), [menuData, menuLanguage]);
  const hasUrdu = menuData ? hasUrduMenuText(menuData) : false;
  const [offersSelected, setOffersSelected] = useState(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorType, setErrorType] = useState<MenuErrorType | null>(null);
  const [activeCategoryId, setActiveCategoryId] = useState<string | number>('');
  const [customerSearchQuery, setCustomerSearchQuery] = useState<string>('');
  const [customerFavorites, setCustomerFavorites] = useState<string[]>(() => route.code ? getCustomerFavorites(route.code) : []);
  const [customerUserId, setCustomerUserId] = useState<string | null>(null);
  const [favoriteSyncError, setFavoriteSyncError] = useState('');
  const [favoritesSelected, setFavoritesSelected] = useState(false);
  const [layoutMode, setLayoutMode] = useState<'list' | 'grid'>('list');
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    route.code ? getLocalCart(route.code) : []
  );
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [optionPickerItem, setOptionPickerItem] = useState<MenuItem | null>(null);
  useEffect(() => { setIsCartOpen(false); }, [route.type, route.code, route.itemId, route.tableId]);
  useEffect(() => { setOffersSelected(false); }, [route.code]);
  useEffect(() => {
    setFavoriteSyncError('');
    setFavoritesSelected(false);
    if (!route.code) { setCustomerFavorites([]); return; }
    if (!customerUserId) { setCustomerFavorites(getCustomerFavorites(route.code)); return; }
    let active = true;
    setCustomerFavorites([]);
    void readCustomerFavorites(route.code).then(rows => {
      if (active && rows) setCustomerFavorites(rows);
    }).catch(() => {
      if (active) setFavoriteSyncError('Account favorites could not be synced.');
    });
    return () => { active = false; };
  }, [route.code, customerUserId]);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [offerSnapshot, setOfferSnapshot] = useState<OfferSnapshot | null>(null);
  const [cartReviewNotice, setCartReviewNotice] = useState('');
  const [reviewingCart, setReviewingCart] = useState(false);
  const [recommendationContext, setRecommendationContext] = useState<{ code: string; plan: RecommendationPlan | null } | null>(null);
  const cartItemsRef = useRef(cartItems);
  cartItemsRef.current = cartItems;
  const menuRequestId = useRef(0);
  const [menuDataCode, setMenuDataCode] = useState('');
  const isCustomerRoute = route.type === 'menu' || route.type === 'dish';
  const routeCodeRef = useRef(route.code);
  routeCodeRef.current = route.code;
  useEffect(() => {
    if (!isCustomerRoute) return;
    let active = true;
    void fetchMenuRecommendations(route.code).then(plan => {
      if (active) setRecommendationContext({ code: route.code, plan });
    });
    return () => { active = false; };
  }, [isCustomerRoute, route.code]);

  // Sync local cart when restaurant code changes
  useEffect(() => {
    if (route.code) {
      const saved = getLocalCart(route.code);
      cartItemsRef.current = saved;
      setCartItems(saved);
    }
    setCartNotice(null);
  }, [route.code]);

  // Purely local-only Add to Cart handler (no backend writes)
  const handleAddToCart = useCallback(
    (item: MenuItem, qty: number = 1, selections?: DishOptionSelections) => {
      if (!route.code || !menuData) return;
      if (!selections && item.order_options?.some(group => group.is_available)) {
        setOptionPickerItem(item);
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
        saveLocalCart(route.code, updated);
        cartItemsRef.current = updated;
        return updated;
      });
    },
    [route.code, menuData]
  );

  // Purely local-only quantity update handler (no backend writes)
  const handleUpdateCartQuantity = useCallback(
    (id: string | number, newQuantity: number) => {
      if (!route.code) return;
      setCartItems((prev) => {
        let updated: CartItem[];
        if (newQuantity <= 0) {
          updated = prev.filter((i) => (i.lineKey ?? String(i.id)) !== String(id));
        } else {
          updated = prev.map((i) =>
            (i.lineKey ?? String(i.id)) === String(id) ? { ...i, quantity: newQuantity } : i
          );
        }
        saveLocalCart(route.code, updated);
        cartItemsRef.current = updated;
        return updated;
      });
    },
    [route.code]
  );

  // Clear local cart
  const handleClearCart = useCallback(() => {
    if (!route.code) return;
    clearLocalCart(route.code);
    cartItemsRef.current = [];
    setCartItems([]);
    setCartNotice(null);
  }, [route.code]);

  const handleUpgradeBundle = useCallback((bundleId: string) => {
    const bundle = offerSnapshot?.bundles.find(candidate => candidate.id === bundleId);
    if (!route.code || !bundle) {
      setCartNotice('This bundle is no longer available. Check the current menu.');
      return;
    }
    const upgraded = applyBundleUpgrade(cartItemsRef.current, bundleCartItem(bundle), CURRENCY_CODE);
    if (!upgraded) {
      setCartNotice('The items for this bundle are no longer in your selection. Check current prices.');
      return;
    }
    cartItemsRef.current = upgraded;
    saveLocalCart(route.code, upgraded);
    setCartItems(upgraded);
    setCartNotice('Bundle applied. Review the updated selection and current prices before opening WhatsApp.');
  }, [offerSnapshot, route.code]);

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
  const handleLogout = useCallback(async (path = '/login') => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    navigate(path);
  }, [navigate]);

  // Load customer menu when restaurant code changes
  const loadMenu = useCallback(() => {
    const requestId = ++menuRequestId.current;
    if (!route.code) {
      setMenuData(null);
      setMenuDataCode('');
      setErrorType(null);
      return;
    }

    setLoading(true);
    setErrorType(null);

    fetchPricedMenu(route.code).then(({ data, errorType, snapshot }) => {
      if (requestId !== menuRequestId.current) return;
      setLoading(false);

      if (errorType || !data) {
        setErrorType(errorType || 'not_found');
        setMenuData(null);
      } else {
        const reconciled = reconcileLocalCart(cartItemsRef.current,
          [...data.items, ...(snapshot?.bundles ?? []).map(bundleCartItem)], CURRENCY_CODE);
        cartItemsRef.current = reconciled.items;
        setCartItems(reconciled.items);
        saveLocalCart(route.code, reconciled.items);
        setCartNotice(reconciled.changed
          ? 'Your saved selection was updated to the current menu. Prices and details may have changed, and dishes no longer offered were removed. Please confirm your selection with staff.'
          : null);
        setMenuData(data);
        setOfferSnapshot(snapshot);
        setMenuDataCode(route.code);
        setErrorType(null);
        if (data.categories && data.categories.length > 0) {
          setActiveCategoryId(data.categories[0].id);
        }
        // Requirement: log 'menu_open' event
        logEvent(route.code, 'menu_open', route.tableId, null);
      }
    });
  }, [route.code, route.tableId]);

  const refreshPricing = useCallback(async (scheduled = false, code = route.code): Promise<string | null> => {
    const unavailable = 'Prices and offers could not be verified. Check again before ordering.';
    if (routeCodeRef.current !== code) return unavailable;
    const requestId = ++menuRequestId.current;
    if (!scheduled) {
      setReviewingCart(true);
      setCartReviewNotice('');
    }
    const { data, snapshot } = await fetchPricedMenu(code);
    if (requestId !== menuRequestId.current || routeCodeRef.current !== code) return unavailable;
    setReviewingCart(false);
    if (!data) {
      setOfferSnapshot(null);
      setMenuData(previous => previous && { ...previous, items: previous.items.map(item =>
        item.offer ? { ...item, price: item.offer.original, offer: undefined } : item) });
      const withoutOffers = cartItemsRef.current.filter(item => !item.offer?.contents)
        .map(item => item.offer ? { ...item, price: item.offer.original, offer: undefined } : item);
      cartItemsRef.current = withoutOffers;
      setCartItems(withoutOffers);
      saveLocalCart(route.code, withoutOffers);
      setCartReviewNotice('Prices could not be checked. Refresh before showing this selection to staff.');
      return unavailable;
    }
    const hadOffers = cartItemsRef.current.some(item => item.offer);
    const reconciled = reconcileLocalCart(cartItemsRef.current,
      [...data.items, ...(snapshot?.bundles ?? []).map(bundleCartItem)], CURRENCY_CODE);
    cartItemsRef.current = reconciled.items;
    setCartItems(reconciled.items);
    saveLocalCart(route.code, reconciled.items);
    setMenuData(data);
    setOfferSnapshot(snapshot);
    const message = !snapshot && (hadOffers || code.toLowerCase() !== 'demo') ? unavailable
      : reconciled.changed ? 'Prices or availability changed. Review the updated selection.'
      : 'Selection checked against the current menu.';
    setCartReviewNotice(message);
    if (reconciled.changed) setCartNotice(message);
    return !snapshot || reconciled.changed ? message : null;
  }, [route.code]);

  useEffect(() => {
    const pending = window.history.state?.customerReorder;
    if (route.type !== 'menu' || !menuData || menuDataCode !== route.code || !pending || !Array.isArray(pending.lines)) return;
    window.history.replaceState({}, '', window.location.href);
    const rebuilt = buildCustomerReorder(pending, menuData.items, offerSnapshot, CURRENCY_CODE);
    const merged = mergeReorderItems(cartItemsRef.current, rebuilt.items);
    if (!merged) {
      setCartNotice('This order is above the current table-order limits. Your existing selection was kept.');
      setIsCartOpen(true);
      return;
    }
    cartItemsRef.current = merged;
    setCartItems(merged);
    saveLocalCart(route.code, merged);
    setCartNotice(rebuilt.unavailable
      ? `${rebuilt.unavailable} previous item${rebuilt.unavailable === 1 ? ' was' : 's were'} unavailable and skipped. Current menu prices and options were restored for the rest.`
      : 'Previous items were added. Current menu prices and options were restored; review before submitting.');
    setIsCartOpen(true);
    void refreshPricing();
  }, [route.type, route.code, menuData, menuDataCode, offerSnapshot, refreshPricing]);

  useEffect(() => {
    const delay = snapshotDelay(offerSnapshot);
    if (menuDataCode !== route.code || !isCustomerRoute || delay === null || !Number.isFinite(delay)) return;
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
  }, [offerSnapshot, menuDataCode, route.code, isCustomerRoute, refreshPricing]);

  // Trigger customer menu fetch only on customer menu routes
  useEffect(() => {
    if (isCustomerRoute && menuDataCode !== route.code) {
      loadMenu();
    }
    return () => { menuRequestId.current += 1; };
  }, [isCustomerRoute, route.code, loadMenu, menuDataCode]);

  // Group items by category (customer menu) with search filtering
  const categorizedItems = useMemo(() => {
    if (!translatedMenu) return [];
    const query = customerSearchQuery.trim().toLowerCase();
    return translatedMenu.categories
      .map((category) => ({
        category,
        items: translatedMenu.items.filter((item) => {
          const matchesCategory = String(item.category_id) === String(category.id);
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
  }, [translatedMenu, customerSearchQuery, customerFavorites, favoritesSelected]);

  // Selected item for customer dish page
  const selectedItem = useMemo(() => {
    if (!translatedMenu || !route.itemId) return null;
    return (
      translatedMenu.items.find((item) => String(item.id) === String(route.itemId)) ||
      null
    );
  }, [translatedMenu, route.itemId]);

  // Scroll to category section (customer menu)
  const handleSelectCategory = (catId: string | number) => {
    setOffersSelected(false);
    setFavoritesSelected(false);
    setActiveCategoryId(catId);
    const element = document.getElementById(`category-${catId}`);
    if (element) {
      const yOffset = -120; // Offset for header + sticky category bar
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  const handleSelectOffers = () => {
    setOffersSelected(true);
    setCustomerSearchQuery('');
    requestAnimationFrame(() => document.getElementById('menu-main')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const hasOffers = Boolean(
    menuData && (menuData.items.some(item => item.offer) || menuData.promotions?.some(promotion => promotion.is_active !== false))
  ) || Boolean(offerSnapshot?.bundles.length || offerSnapshot?.discounts.length);

  const handleToggleFavorite = (dishId: string | number) => {
    const next = toggleCustomerFavorite(route.code, dishId);
    setCustomerFavorites(next);
    setFavoriteSyncError('');
    if (customerUserId) {
      void writeCustomerFavorite(route.code, dishId, next.includes(String(dishId))).catch(() => {
        setFavoriteSyncError('Favorite saved on this device, but account sync failed. Check your connection.');
      });
    }
  };

  // Password recovery routes directly to a dedicated update form.
  if (route.type === 'pilot-preview') return <PilotModelPreview />;
  if (route.type === 'staging-authz' && __STAGING_AUTHZ_DIAGNOSTICS__) {
    return <StagingAuthzDiagnostic />;
  }
  if (route.type === 'customer-account') return <CustomerAccount
    restaurantCode={route.code} table={route.tableId}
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
    if (!authChecking && session) {
      navigate('/owner');
      return null;
    }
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
    if (!authChecking && session) {
      navigate('/owner');
      return null;
    }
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
        <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#131714] text-[#1C2520] dark:text-[#F5F2EB] flex flex-col items-center justify-center p-4 transition-colors">
          <div className="w-10 h-10 border-3 border-[#C5A059] border-t-transparent rounded-full animate-spin mb-3" />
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

    return <OwnerDashboard onLogout={handleLogout} />;
  }

  // 3. Root / home screen
  if (route.type === 'home') {
    return (
      <HomeScanner
        onNavigateToCode={(code, table) => {
          const query = table ? `?t=${encodeURIComponent(table)}` : '';
          navigate(`/m/${encodeURIComponent(code)}${query}`);
        }}
        onNavigateToOwner={() => navigate(session ? '/owner' : '/login')}
      />
    );
  }

  // 4. Loading state for customer menu
  if (loading || (menuData && menuDataCode !== route.code)) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#131714] text-[#1C2520] dark:text-[#F5F2EB] flex flex-col items-center justify-center p-4 transition-colors">
        <div className="w-10 h-10 border-3 border-[#C5A059] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold tracking-wide">Loading menu...</p>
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
        onTryDemo={() => navigate('/m/demo?t=4')}
      />
    );
  }

  if (route.type === 'dish' && !selectedItem) {
    return (
      <MenuNotFound
        code={route.code}
        errorType="not_found"
        onTryDemo={closeDish}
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
      upgradeMode={upgradeMode} /> : null;
  }

  // 7. Main Customer Menu View (/m/:code)
  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#131714] text-[#1C2520] dark:text-[#F5F2EB] pb-24 transition-colors">
      {/* Sticky Branding Header with Overlaid Identity & Top-Right Theme Toggle */}
      <Header
        restaurant={menuData.restaurant}
        tableId={route.tableId}
        hasUrdu={hasUrdu}
        language={menuLanguage}
        onToggleLanguage={() => {
          setLanguageSelection({ code: route.code, language: menuLanguage === 'ur' ? 'original' : 'ur' });
          setCustomerSearchQuery('');
          setOffersSelected(false);
        }}
        onOpenCustomerAccount={() => navigate(`/account?restaurant=${encodeURIComponent(route.code)}${route.tableId ? `&t=${encodeURIComponent(route.tableId)}` : ''}`)}
      />

      {/* Sticky Category Bar with Customer Search and Category Chips */}
      <CategoryBar
        categories={translatedMenu.categories}
        activeCategoryId={activeCategoryId}
        onSelectCategory={handleSelectCategory}
        searchQuery={customerSearchQuery}
        onSearchChange={(query) => { setCustomerSearchQuery(query); setOffersSelected(false); }}
        hasOffers={hasOffers}
        offersSelected={offersSelected}
        onSelectOffers={handleSelectOffers}
        favoriteCount={customerFavorites.length}
        favoritesSelected={favoritesSelected}
        onSelectFavorites={() => {
          setCustomerSearchQuery('');
          setOffersSelected(false);
          setFavoritesSelected(value => !value);
        }}
      />
      {favoriteSyncError && <p role="status" className="menu-container mt-2 rounded-xl border border-[#C5A059]/40 bg-[#FCF7E8] px-3 py-2 text-xs text-[#6C5424] dark:bg-[#242D26] dark:text-[#EADCB9]">{favoriteSyncError}</p>}

      {/* Menu Categories and Dishes */}
      <main id="menu-main" className="menu-container scroll-mt-24 pt-3 md:pt-4 space-y-4 md:space-y-6">
        {route.tableId && supabase && (
          <Suspense fallback={null}>
            <CustomerService key={JSON.stringify([route.code, route.tableId])} code={route.code} table={route.tableId} />
          </Suspense>
        )}
        {cartNotice && <p role="status" className="rounded-xl border border-amber-400/40 bg-amber-100/70 dark:bg-amber-900/20 p-4 text-sm">{cartNotice}</p>}
        {offersSelected ? (
          <section aria-label="Restaurant offers" className="space-y-3">
            <PromotionsBanner promotions={menuData.promotions} />
            <MenuOffers snapshot={offerSnapshot} dishes={menuData.items} quantities={cartQuantities}
              onAdd={handleAddToCart} onUpdate={handleUpdateCartQuantity} />
          </section>
        ) : <>
        {/* Responsive Customer Grid / List Switch (Requirement 2) */}
        <div className="flex items-center justify-between pb-1 text-xs border-b border-[#E6E2D8]/70 dark:border-[#2F3B32]/70">
          <span className="text-xs font-semibold text-[#636D64] dark:text-[#9BA69C]">
            {customerSearchQuery ? `Search Results` : `Menu Selection`}
          </span>

          <div
            role="group"
            aria-label="Menu layout switch"
            className="flex items-center p-0.5 bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] rounded-xl"
          >
            <button
              type="button"
              onClick={() => setLayoutMode('list')}
              aria-label="Switch to list view"
              aria-pressed={layoutMode === 'list'}
              className={`min-h-[44px] min-w-[44px] p-1.5 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                layoutMode === 'list'
                  ? 'bg-[#283618] text-[#FAF8F5] dark:bg-[#C5A059] dark:text-[#131714] shadow-xs'
                  : 'text-[#636D64] dark:text-[#9BA69C] hover:text-[#1C2520] dark:hover:text-[#F5F2EB]'
              }`}
              title="List view"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('grid')}
              aria-label="Switch to grid view"
              aria-pressed={layoutMode === 'grid'}
              className={`min-h-[44px] min-w-[44px] p-1.5 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                layoutMode === 'grid'
                  ? 'bg-[#283618] text-[#FAF8F5] dark:bg-[#C5A059] dark:text-[#131714] shadow-xs'
                  : 'text-[#636D64] dark:text-[#9BA69C] hover:text-[#1C2520] dark:hover:text-[#F5F2EB]'
              }`}
              title="Grid view"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {favoritesSelected && categorizedItems.length === 0 ? (
          <div className="rounded-2xl border border-[#E6E2D8] bg-white p-5 text-center text-sm dark:border-[#2F3B32] dark:bg-[#1A201B]">
            <p className="font-bold">No saved dishes yet</p>
            <p className="mt-1 text-xs text-[#636D64] dark:text-[#9BA69C]">Tap the heart on a dish to save it on this device.</p>
          </div>
        ) : customerSearchQuery && categorizedItems.length === 0 ? (
          <div className="text-center py-12 px-4 bg-[#FFFFFF] dark:bg-[#1A201B] rounded-3xl border border-[#E6E2D8] dark:border-[#2F3B32] shadow-xs">
            <p className="text-base font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading">No dishes found</p>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1.5 max-w-xs mx-auto leading-relaxed">
              No menu items match &ldquo;{customerSearchQuery}&rdquo;. Try another term or clear your search.
            </p>
            <button
              type="button"
              onClick={() => setCustomerSearchQuery('')}
              className="mt-4 px-4 py-2 bg-[#283618] dark:bg-[#C5A059] text-[#FAF8F5] dark:text-[#131714] text-xs font-bold rounded-xl cursor-pointer active:scale-95 transition-all shadow-xs"
            >
              Clear Search
            </button>
          </div>
        ) : (
          categorizedItems.map(({ category, items }) => (
            <section
              key={category.id}
              id={`category-${category.id}`}
              className="scroll-mt-36"
            >
              <div className="flex items-center gap-2 mb-3">
                <h2 className="text-lg font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading tracking-tight capitalize">
                  <bdi>{category.name}</bdi>
                </h2>
                <span className="text-xs font-semibold text-[#636D64] dark:text-[#9BA69C] bg-[#F3EFEA] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] px-2 py-0.5 rounded-full">
                  {items.length}
                </span>
              </div>

              {items.length === 0 ? (
                <p className="text-xs text-[#636D64] dark:text-[#9BA69C] italic py-2">
                  No items in this section.
                </p>
              ) : layoutMode === 'list' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:gap-4">
                  {items.map((item) => (
                    <MenuItemCard
                      key={item.id}
                      item={item}
                      currency={CURRENCY_CODE}
                      quantity={item.order_options?.some(group => group.is_available) ? 0 : cartQuantities[String(item.id)] || 0}
                      onAddToCart={handleAddToCart}
                      onUpdateQuantity={handleUpdateCartQuantity}
                      onClick={() => openDish(item.id)}
                      isFavorite={customerFavorites.includes(String(item.id))}
                      onToggleFavorite={dish => handleToggleFavorite(dish.id)}
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-5">
                  {items.map((item) => (
                    <MenuItemGridCard
                      key={item.id}
                      item={item}
                      currency={CURRENCY_CODE}
                      quantity={item.order_options?.some(group => group.is_available) ? 0 : cartQuantities[String(item.id)] || 0}
                      onAddToCart={handleAddToCart}
                      onUpdateQuantity={handleUpdateCartQuantity}
                      onClick={() => openDish(item.id)}
                      isFavorite={customerFavorites.includes(String(item.id))}
                      onToggleFavorite={dish => handleToggleFavorite(dish.id)}
                    />
                  ))}
                </div>
              )}
            </section>
          ))
        )}
        </>}

        {/* Quiet heritage footer */}
        <footer className="pt-8 text-center text-xs text-[#636D64] dark:text-[#9BA69C] space-y-1">
          <div className="flex items-center justify-center gap-1.5 font-medium">
            <Utensils className="w-3.5 h-3.5 text-[#C5A059]" />
            <span className="capitalize">{menuData.restaurant.name}</span>
          </div>
          <p>Tap any dish to preview in 3D and Augmented Reality</p>
          <MenuFeedback key={route.code} code={route.code} table={route.tableId} />
          <MenuLoyalty key={route.code} code={route.code} />
        </footer>
      </main>

      {route.type === 'dish' && selectedItem && (
        <DishDetailsModal onClose={closeDish}>
          <DishDetails
            key={`${route.code}:${selectedItem.id}`}
            item={selectedItem}
            code={route.code}
            tableId={route.tableId}
            onClose={closeDish}
            cartQuantity={selectedItem.order_options?.some(group => group.is_available) ? 0 : cartQuantities[String(selectedItem.id)] || 0}
            onAddToCart={handleAddToCart}
            onUpdateCartQuantity={handleUpdateCartQuantity}
            recommendations={recommendationSection('Goes well with', [selectedItem.id])}
          />
        </DishDetailsModal>
      )}

      {/* Floating Order Selection Indicator */}
      <CartFloatingBar
        totalCount={cartTotals.totalCount}
        totalAmount={cartTotals.totalAmount}
        currency={CURRENCY_CODE}
        onOpenCart={() => { setIsCartOpen(true); void refreshPricing(); }}
      />

      <DishOptionsDialog
        item={optionPickerItem}
        onClose={() => setOptionPickerItem(null)}
        onAdd={(item, selections) => { handleAddToCart(item, 1, selections); setOptionPickerItem(null); }}
      />

      {/* Local Order Selection Modal / Drawer */}
      <CartDrawer
        key={route.code}
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        currency={CURRENCY_CODE}
        tableId={route.tableId}
        onUpdateQuantity={handleUpdateCartQuantity}
        onClearCart={handleClearCart}
        restaurant={menuData.restaurant.name}
        restaurantCode={route.code}
        cartNotice={cartNotice}
        onRefreshOrder={code => refreshPricing(false, code)}
        reviewing={reviewingCart}
        reviewNotice={cartReviewNotice}
        onReview={() => void refreshPricing()}
        recommendations={isCartOpen ? recommendationSection('Complete your meal', cartItems.map(item => item.id)) : null}
      />
    </div>
  );
}

