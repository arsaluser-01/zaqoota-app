const isMenuPath = (pathname: string) => /^\/m\/[^/]+\/?$/.test(pathname);

/** Handle auth results only on the public menu route, even if a redirect drops our marker. */
export function isCustomerAuthCallback(url: URL, params: Record<string, string>): boolean {
  if (!isMenuPath(url.pathname)) return false;
  return Boolean(params.access_token || params.error || params.error_description || params.error_code);
}

/** Keep the shared owner/staff client away from callbacks on customer menu URLs. */
export function getAuthCallbackRouting(pathname: string) {
  const sharedCallback = pathname === '/owner' || pathname === '/reset-password';
  return {
    customerDetectSessionInUrl: isCustomerAuthCallback,
    sharedDetectSessionInUrl: sharedCallback,
  };
}
