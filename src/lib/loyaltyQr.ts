import { isLoyaltyCredential } from './loyalty';

const prefix = 'foodlantern:loyalty:v1:';

/** Wrap only the temporary stamp/reward action code from loyalty_present. */
export function loyaltyQrPayload(actionCode: string): string | null {
  return isLoyaltyCredential(actionCode) ? prefix + actionCode.toLowerCase() : null;
}

/** Plain links, raw QR credentials, other QR formats, and malformed data are not accepted. */
export function readLoyaltyQr(payload: string): string | null {
  if (!payload.startsWith(prefix) || payload.length !== prefix.length + 36) return null;
  const code = payload.slice(prefix.length);
  return isLoyaltyCredential(code) ? code.toLowerCase() : null;
}
