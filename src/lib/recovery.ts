export function readRecoveryRedirect(location: Pick<Location, 'pathname' | 'search' | 'hash'>) {
  const query = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const error = hash.get('error_code') || query.get('error_code') || hash.get('error') || query.get('error');

  return {
    requested: location.pathname === '/reset-password' || query.get('recovery') === '1' || hash.get('type') === 'recovery',
    error: error ? 'This reset link is invalid or has expired. Request a new link.' : null,
  };
}

export const minimumPasswordLength = 10;

export function validateNewPassword(password: string, confirmation: string): string | null {
  if (password.length < minimumPasswordLength) return `Use at least ${minimumPasswordLength} characters for your password.`;
  if (password !== confirmation) return 'The passwords do not match.';
  return null;
}
