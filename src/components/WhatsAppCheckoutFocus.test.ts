import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Keep the repository check DOM-independent; visual focus is covered separately.
const source = readFileSync(new URL('./WhatsAppCheckout.tsx', import.meta.url), 'utf8');

describe('guest checkout review focus contract', () => {
  it('keeps the in-flight review control focusable while guarding duplicate review', () => {
    const review = source.match(/<button ref=\{reviewButton\}[^>]+>/)?.[0];
    expect(review).toContain('aria-disabled={busy}');
    expect(review).not.toMatch(/\sdisabled=/);
    expect(source).toContain('if (reviewing.current) return');
  });

  it('only transfers orphaned review focus to the non-tabbable preview heading', () => {
    expect(source).toContain('focusPreview.current = document.activeElement === reviewButton.current');
    expect(source).toContain('if (document.activeElement === document.body) previewHeading.current?.focus()');
    expect(source).toContain('<h4 ref={previewHeading} tabIndex={-1}');
  });
});
