import { isLoyaltyCredential } from './loyalty';

const tabCredentials = new Map<string, string>();

export function rememberLoyaltyCardCredential(code: string, credential: string) {
  if (isLoyaltyCredential(credential)) tabCredentials.set(code, credential);
}

export function readLoyaltyCardCredential(code: string): string | null {
  try {
    const saved = localStorage.getItem('zaqoota-loyalty:' + code);
    if (saved && isLoyaltyCredential(saved)) return saved;
  } catch { /* Storage-denied tabs can still use a card joined or restored here. */ }
  return tabCredentials.get(code) ?? null;
}
