export interface RouteInfo {
  type: 'admin' | 'home' | 'menu' | 'dish' | 'login' | 'signup' | 'owner' | 'reset' | 'pilot-preview' | 'staff' | 'loyalty-staff' | 'customer-account' | 'privacy';
  code: string;
  itemId?: string;
  tableId: string | null;
  invalidLink?: true;
  invalidTable?: true;
}

export function parseRoute(pathname: string, search: string): RouteInfo {
  if (pathname.endsWith('//')) return invalidRoute;
  if (pathname.length > 1 && pathname.endsWith('/')) pathname = pathname.slice(0, -1);
  if (pathname === '/admin') return {type:'admin',code:'',tableId:null};
  if (pathname === '/privacy') return { type: 'privacy', code: '', tableId: null };
  if (pathname === '/staff') return { type: 'staff', code: '', tableId: null };
  const searchParams = new URLSearchParams(search);
  const tableId = searchParams.get('t') || searchParams.get('table');
  const diningTable = readDiningTable(searchParams);
  // Keep the physical callback on the customer-only menu path so Supabase can consume it.
  if (pathname === '/m/demo' && searchParams.get('customer_auth') === '1' && searchParams.get('customer_return') === 'account') {
    return { type: 'customer-account', code: '', tableId: null };
  }
  if (pathname === '/account') return diningTable === undefined ? conflictingTables : {
    type: 'customer-account', code: searchParams.get('restaurant') || '', tableId: diningTable,
  };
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

  const loyaltyStaffMatch = pathname.match(/^\/loyalty\/staff\/([^/]+)$/);
  if (loyaltyStaffMatch) {
    const code = decodeRouteSegment(loyaltyStaffMatch[1]);
    return code ? { type: 'loyalty-staff', code, tableId: null } : invalidRoute;
  }

  // Match /m/:code/item/:id
  const dishMatch = pathname.match(/^\/m\/([^/]+)\/item\/([^/]+)$/);
  if (dishMatch) {
    const code = decodeRouteSegment(dishMatch[1]);
    const itemId = decodeRouteSegment(dishMatch[2]);
    if (!code || !itemId) return invalidRoute;
    if (diningTable === undefined) return conflictingTables;
    return {
      type: 'dish',
      code,
      itemId,
      tableId: diningTable,
    };
  }

  // Match /m/:code
  const menuMatch = pathname.match(/^\/m\/([^/]+)$/);
  if (menuMatch) {
    const code = decodeRouteSegment(menuMatch[1]);
    if (!code) return invalidRoute;
    if (diningTable === undefined) return conflictingTables;
    return {
      type: 'menu',
      code,
      tableId: diningTable,
    };
  }

  return pathname === '/' ? { type: 'home', code: '', tableId } : invalidRoute;
}


const invalidRoute: RouteInfo = { type: 'home', code: '', tableId: null, invalidLink: true };

const conflictingTables: RouteInfo = { ...invalidRoute, invalidTable: true };

function readDiningTable(params: URLSearchParams): string | null | undefined {
  const labels = [...new Set([...params.getAll('t'), ...params.getAll('table')].map(value => value.trim()).filter(Boolean))];
  return labels.length > 1 ? undefined : labels[0] ?? null;
}

function decodeRouteSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

const titles: Partial<Record<RouteInfo['type'], string>> = {
  admin: 'Operations', staff: 'Manager', 'loyalty-staff': 'Loyalty', owner: 'Owner portal', login: 'Sign in',
  signup: 'Create account', reset: 'Reset password', 'customer-account': 'Your account', privacy: 'Privacy',
};

/** Browser tab title: the restaurant on its own menu, otherwise the kind of page. */
export function pageTitle(type: RouteInfo['type'], restaurantName?: string): string {
  const page = type === 'menu' || type === 'dish' ? restaurantName : titles[type];
  return page ? `${page} · Daavaro` : 'Daavaro';
}
