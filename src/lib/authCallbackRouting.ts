/** Route URL sessions only on explicit application callback destinations. */
export function getAuthCallbackRouting(pathname: string, search: string) {
  const customerCallback = /^\/m\/[^/]+\/?$/.test(pathname) &&
    new URLSearchParams(search).get('customer_auth') === '1';
  const sharedCallback = !customerCallback && (pathname === '/owner' || pathname === '/reset-password');
  return {
    customerDetectSessionInUrl: customerCallback,
    sharedDetectSessionInUrl: sharedCallback,
  };
}
