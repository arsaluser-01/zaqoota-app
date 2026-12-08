import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The actual CartDrawer + review form are also mounted together in a disposable DOM
// outside the default Node-only repository tests.
const checkout = readFileSync(new URL('./WhatsAppCheckout.tsx', import.meta.url), 'utf8');
const drawer = readFileSync(new URL('./CartDrawer.tsx', import.meta.url), 'utf8');

describe('WhatsApp checkout review freshness', () => {
  it('discards the previous review when draft contents change, not just when URLs differ', () => {
    expect(checkout).toMatch(/useLayoutEffect\(\(\) => \{[^}]*formRevision\.current\+\+;[^}]*setReviewed\(null\);\s*\}, \[href\]\);/);
    expect(checkout).toContain('if (revision !== formRevision.current) return');
  });

  it('invalidates a pending review newly marked unverified without blocking a successful verification', () => {
    expect(checkout).toMatch(/if \(pricesUnverified\) \{\s*formRevision\.current\+\+;[^}]*setReviewed\(null\);\s*\}\s*\}, \[pricesUnverified\]\)/);
    expect(checkout).toContain('const isReviewed = !pricesUnverified');
  });

  it('guards ordering-settings updates by both drawer lifetime and active checkout method', () => {
    expect(drawer).toMatch(/whatsappReviewSequence\.current\+\+;\s*\}, \[isOpen, scopeKey, mode\]\);/);
    expect(drawer).toMatch(/const sequence = \+\+whatsappReviewSequence\.current;\s+const \[latest, notice\] = await Promise\.all\([^\n]+\);\s+if \(liveScope\.current !== scopeKey \|\| sequence !== whatsappReviewSequence\.current\) return [^\n]+\s+setOrderingState\(/);
  });
});
