# Next steps — Zaqoota

## Active
1. Finish the authenticated two-tenant read/write matrix with distinct owner, manager and waiter sessions; never simulate users with privileged SQL.
2. Use an actual assigned waiter session to test direct unassigned-table RPC denial and verify waiter-only navigation; the in-app tab currently available is a manager session and native Edge is minimized.
3. Verify foreground browser notification receipt and duplicate suppression. Queue polling/recovery is verified; OS/audio receipt and locked-phone delivery are not.
4. Capture full 390×844, 768×1024 and 1440×900 layouts using a browser that supports explicit viewport sizing; the in-app browser exposes no resize control in the current session.
5. Keep draft PR #58 open/unmerged and production unchanged. Commit `a0fb62d` is pushed; Cloudflare reports the protected branch preview deployed successfully. No migration was needed.
6. Continue Milestone 4 optional accounts, loyalty completion and recommendation intelligence. A deterministic cart-aware bundle replacement fix is implemented and locally validated in this checkpoint.

## Verified checkpoint · 30 November 2026
- Source/deployment is `a0fb62d` at the protected Cloudflare Pages preview, targeting isolated Supabase staging `xhmjsqpegnmexqasjuvr`; draft PR #58 remains open/unmerged.
- Bill request `af8a6d67-6df4-4d4a-8e4e-576bbe42fb2c` was pending/escalated while the waiter page was suspended, then appeared after the page resumed and was accepted/completed by the assigned waiter. Fresh request `df59026d-b429-40dd-af8c-ff9bb70681fa` appeared after active polling, was accepted/completed, and the customer status updated. No backend/query defect was confirmed.
- Staff queue normalization and tests now preserve all four supported request kinds, including bill; malformed kinds/statuses are ignored. This is a frontend regression guard, not backend authorization proof.
- Cart replacement recommendations now require all loose bundle contents and quantities without option modifiers; add-on recommendations remain unchanged. Twelve focused tests, TypeScript, production build and build-safety checks passed. Existing large model-viewer chunk warning remains.
- No staging migration/data change or production operation was made. `dist-build-check/` and `mock-menu-upload.png` remain preserved.

## Parked / Later
- Live two-tenant denials, direct unassigned-table RPC denial, actual browser/OS notification receipt, viewport screenshots, physical phone behavior, final POS billing and order-linked loyalty remain unverified or deferred.
- Keep PR #58 unmerged; do not change production, payments, paid AI, WhatsApp sending, DNS/Hostinger, R2 or backups.
