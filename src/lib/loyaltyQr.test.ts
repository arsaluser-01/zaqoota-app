import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { expect, it, vi } from 'vitest';
import { loyaltyQrPayload, readLoyaltyQr } from './loyaltyQr';

vi.mock('./supabase', () => ({ supabase: null }));
const oneTime = 'dbfb3782-f71e-4eb2-8d2a-e40ebf24e353';
const other = 'f183f4f9-3b24-475b-ba4b-59e2667c3dc4';

it('decodes an actual rendered QR payload with the same browser scanner decoder', () => {
  const payload = loyaltyQrPayload(oneTime)!;
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' }).modules;
  const scale = 5, margin = 4, width = (qr.size + margin * 2) * scale;
  const rgba = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
    const r = Math.floor(y / scale) - margin, c = Math.floor(x / scale) - margin;
    if (r < 0 || c < 0 || r >= qr.size || c >= qr.size || !qr.get(r, c)) continue;
    const n = 4 * (y * width + x);
    rgba[n] = rgba[n + 1] = rgba[n + 2] = 0;
  }
  const decoded = jsQR(rgba, width, width, { inversionAttempts: 'dontInvert' });
  expect(decoded?.data).toBe(payload);
  expect(readLoyaltyQr(decoded!.data)).toBe(oneTime);
  expect(payload).not.toContain(other);
});

it('rejects generic QR values and unwrapped UUIDs such as recovery keys', () => {
  for (const value of [other, 'https://example.com/?code=' + oneTime, 'foodlantern:loyalty:v2:' + oneTime,
    loyaltyQrPayload(oneTime)! + '?extra=1', 'foodlantern:loyalty:v1:not-a-code']) {
    expect(readLoyaltyQr(value)).toBeNull();
  }
  expect(loyaltyQrPayload('invalid')).toBeNull();
});
