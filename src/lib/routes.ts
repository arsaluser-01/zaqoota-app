export interface RouteInfo {
  type: 'admin' | 'home' | 'menu' | 'dish' | 'login' | 'signup' | 'owner' | 'reset' | 'pilot-preview' | 'staff' | 'loyalty-staff' | 'customer-account';
  code: string;
  itemId?: string;
  tableId: string | null;
  invalidLink?: true;
}

export function parseRoute(pathname: string, search: string): RouteInfo {
  if (pathname.endsWith('//')) return invalidRoute;
  if (pathname.length > 1 && pathname.endsWith('/')) pathname = pathname.slice(0, -1);
  if (pathname === '/admin') return {type:'admin',code:'',tableId:null};
  if (pathname === '/staff') return { type: 'staff', code: '', tableId: null };
  const searchParams = new URLSearchParams(search);
  const tableId = searchParams.get('t') || searchParams.get('table');
  if (pathname === '/account') return { type: 'customer-account', code: searchParams.get('restaurant') || '', tableId };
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
    return {
      type: 'dish',
      code,
      itemId,
      tableId,
    };
  }

  // Match /m/:code
  const menuMatch = pathname.match(/^\/m\/([^/]+)$/);
  if (menuMatch) {
    const code = decodeRouteSegment(menuMatch[1]);
    if (!code) return invalidRoute;
    return {
      type: 'menu',
      code,
      tableId,
    };
  }

  return pathname === '/' ? { type: 'home', code: '', tableId } : invalidRoute;
}


const invalidRoute: RouteInfo = { type: 'home', code: '', tableId: null, invalidLink: true };

function decodeRouteSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}
