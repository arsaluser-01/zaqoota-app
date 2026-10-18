/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { PublicMenuResponse, MenuErrorType } from './types/menu';
import { fetchPublicMenu, logEvent, supabase } from './lib/supabase';
import { Header } from './components/Header';
import { CategoryBar } from './components/CategoryBar';
import { MenuItemCard } from './components/MenuItemCard';
import { DishPage } from './components/DishPage';
import { MenuNotFound } from './components/MenuNotFound';
import { HomeScanner } from './components/HomeScanner';
import { OwnerLogin } from './components/owner/OwnerLogin';
import { OwnerSignup } from './components/owner/OwnerSignup';
import { OwnerDashboard } from './components/owner/OwnerDashboard';
import { Utensils } from 'lucide-react';

interface RouteInfo {
  type: 'home' | 'menu' | 'dish' | 'login' | 'signup' | 'owner';
  code: string;
  itemId?: string;
  tableId: string | null;
}

function parseCurrentRoute(): RouteInfo {
  const pathname = window.location.pathname;
  const searchParams = new URLSearchParams(window.location.search);
  const tableId = searchParams.get('t') || searchParams.get('table');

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
  const [route, setRoute] = useState<RouteInfo>(parseCurrentRoute);
  const [session, setSession] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);

  // Customer menu states
  const [menuData, setMenuData] = useState<PublicMenuResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorType, setErrorType] = useState<MenuErrorType | null>(null);
  const [activeCategoryId, setActiveCategoryId] = useState<string | number>('');

  // Listen to Supabase Auth state changes
  useEffect(() => {
    if (!supabase) {
      setAuthChecking(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthChecking(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setAuthChecking(false);
    });

    return () => subscription.unsubscribe();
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
  const navigate = useCallback((url: string) => {
    window.history.pushState({}, '', url);
    setRoute(parseCurrentRoute());
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  // Logout handler
  const handleLogout = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    navigate('/login');
  }, [navigate]);

  // Load customer menu when restaurant code changes
  const loadMenu = useCallback(() => {
    if (!route.code) {
      setMenuData(null);
      setErrorType(null);
      return;
    }

    setLoading(true);
    setErrorType(null);

    fetchPublicMenu(route.code).then(({ data, errorType }) => {
      setLoading(false);

      if (errorType || !data) {
        setErrorType(errorType || 'not_found');
        setMenuData(null);
      } else {
        setMenuData(data);
        setErrorType(null);
        if (data.categories && data.categories.length > 0) {
          setActiveCategoryId(data.categories[0].id);
        }
        // Requirement: log 'menu_open' event
        logEvent(route.code, 'menu_open', route.tableId, null);
      }
    });
  }, [route.code, route.tableId]);

  // Trigger customer menu fetch only on customer menu routes
  useEffect(() => {
    if (route.type === 'menu' || route.type === 'dish') {
      loadMenu();
    }
  }, [route.type, route.code, loadMenu]);

  // Group items by category (customer menu)
  const categorizedItems = useMemo(() => {
    if (!menuData) return [];
    return menuData.categories.map((category) => ({
      category,
      items: menuData.items.filter(
        (item) => String(item.category_id) === String(category.id)
      ),
    }));
  }, [menuData]);

  // Selected item for customer dish page
  const selectedItem = useMemo(() => {
    if (!menuData || !route.itemId) return null;
    return (
      menuData.items.find((item) => String(item.id) === String(route.itemId)) ||
      null
    );
  }, [menuData, route.itemId]);

  // Scroll to category section (customer menu)
  const handleSelectCategory = (catId: string | number) => {
    setActiveCategoryId(catId);
    const element = document.getElementById(`category-${catId}`);
    if (element) {
      const yOffset = -120; // Offset for header + sticky category bar
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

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

  // 3. Protected Owner Dashboard Route (/owner)
  if (route.type === 'owner') {
    if (authChecking) {
      return (
        <div className="min-h-screen bg-[#F6F7F5] flex flex-col items-center justify-center p-4">
          <div className="w-10 h-10 border-3 border-[#C8372D] border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-sm font-semibold text-[#1C2526]">Checking session...</p>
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
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F7F5] flex flex-col items-center justify-center p-4">
        <div className="w-10 h-10 border-3 border-[#C8372D] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold text-[#1C2526]">Loading menu...</p>
      </div>
    );
  }

  // 5. Not found or error state for customer menu
  if (errorType || !menuData) {
    return (
      <MenuNotFound
        code={route.code}
        errorType={errorType}
        onRetry={loadMenu}
        onTryDemo={() => navigate('/m/demo?t=4')}
      />
    );
  }

  // 6. Dish Detail View (/m/:code/item/:id)
  if (route.type === 'dish') {
    if (!selectedItem) {
      return (
        <MenuNotFound
          code={route.code}
          errorType="not_found"
          onTryDemo={() => navigate(`/m/${encodeURIComponent(route.code)}`)}
        />
      );
    }

    const backUrl = `/m/${encodeURIComponent(route.code)}${
      route.tableId ? `?t=${encodeURIComponent(route.tableId)}` : ''
    }`;

    return (
      <DishPage
        item={selectedItem}
        code={route.code}
        tableId={route.tableId}
        currency={menuData.restaurant.currency || '$'}
        onBack={() => navigate(backUrl)}
      />
    );
  }

  // 7. Main Customer Menu View (/m/:code)
  return (
    <div className="min-h-screen bg-[#F6F7F5] pb-16">
      {/* Sticky Branding Header */}
      <Header
        restaurant={menuData.restaurant}
        tableId={route.tableId}
      />

      {/* Sticky Category Bar */}
      <CategoryBar
        categories={menuData.categories}
        activeCategoryId={activeCategoryId}
        onSelectCategory={handleSelectCategory}
      />

      {/* Menu Categories and Dishes */}
      <main className="max-w-md mx-auto px-4 pt-4 space-y-8">
        {categorizedItems.map(({ category, items }) => (
          <section
            key={category.id}
            id={`category-${category.id}`}
            className="scroll-mt-32"
          >
            <div className="flex items-center gap-2 mb-3">
              <h2 className="text-lg font-bold text-[#1C2526] font-heading tracking-tight">
                {category.name}
              </h2>
              <span className="text-xs font-semibold text-[#6B7678] bg-[#FFFFFF] border border-[#E3E6E3] px-2 py-0.5 rounded-full">
                {items.length}
              </span>
            </div>

            {items.length === 0 ? (
              <p className="text-xs text-[#6B7678] italic py-2">
                No items in this section.
              </p>
            ) : (
              <div className="space-y-3">
                {items.map((item) => (
                  <MenuItemCard
                    key={item.id}
                    item={item}
                    currency={menuData.restaurant.currency || '$'}
                    onClick={() => {
                      const itemUrl = `/m/${encodeURIComponent(route.code)}/item/${encodeURIComponent(item.id)}${
                        route.tableId ? `?t=${encodeURIComponent(route.tableId)}` : ''
                      }`;
                      navigate(itemUrl);
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        ))}

        {/* Quiet footer */}
        <footer className="pt-8 text-center text-xs text-[#6B7678] space-y-1">
          <div className="flex items-center justify-center gap-1.5 font-medium">
            <Utensils className="w-3.5 h-3.5 text-[#C8372D]" />
            <span>{menuData.restaurant.name}</span>
          </div>
          <p>Tap any dish to preview in 3D and Augmented Reality</p>
        </footer>
      </main>
    </div>
  );
}
