# Next steps — Zaqoota

## Active
1. Complete the authenticated two-tenant read/write matrix with distinct customer, owner, manager and waiter principals; never simulate users with privileged SQL.
2. Test waiter-only navigation and direct unassigned-table RPC denial using the actual waiter principal.
3. Finish customer account acceptance after the user opened the one authorized email link. The isolated in-app context still shows signed out; do not request another link unless the user authorizes one. Test second-context favorite sync, eligible history and current-price reorder only with a real session.
4. Manager completed request `28741caf-5252-4382-b10f-df04ba0fbb6d`; after returning the customer menu to foreground, recent water rows showed Completed, but the UI exposed no IDs for exact row correlation.
5. Verify duplicate loyalty receipt handling and concurrent redemption with authorized authenticated users and a genuinely qualifying staging receipt; do not invent a paid order. Then verify browser notification receipt and exact responsive viewports.
6. Keep PR #58 open/unmerged and production unchanged. Customer account code and the duplicate-code guard are in the branch; signed-in customer testing, cross-tenant authorization and POS-linked loyalty remain open.

## Verified checkpoint · 30 November 2026
- Source/deployment is `a0fb62d` at the protected Cloudflare Pages preview, targeting isolated Supabase staging `xhmjsqpegnmexqasjuvr`; draft PR #58 remains open/unmerged.
- Bill request `af8a6d67-6df4-4d4a-8e4e-576bbe42fb2c` was pending/escalated while the waiter page was suspended, then appeared after the page resumed and was accepted/completed by the assigned waiter. Fresh request `df59026d-b429-40dd-af8c-ff9bb70681fa` appeared after active polling, was accepted/completed, and the customer status updated. No backend/query defect was confirmed.
- Staff queue normalization and tests now preserve all four supported request kinds, including bill; malformed kinds/statuses are ignored. This is a frontend regression guard, not backend authorization proof.
- Cart replacement recommendations now require all loose bundle contents and quantities without option modifiers; add-on recommendations remain unchanged. Twelve focused tests, TypeScript, production build and build-safety checks passed. Existing large model-viewer chunk warning remains.
- No staging migration/data change or production operation was made. `dist-build-check/` and `mock-menu-upload.png` remain preserved.

## Current checkpoint · 30 November 2026
- The two reported Table 1 bill request rows exist in isolated staging and are completed. The earlier request was created at 11:29 UTC and accepted at 13:17 UTC while the waiter page had been suspended; the follow-up request was accepted about 45 seconds after creation. No backend loss or supported-kind filter defect is evidenced. The staff queue now refreshes on window focus as well as network reconnection and tab visibility; focused unit coverage passed.
- Migration `20261130232543_customer_loyalty_history` is applied to staging. Actual staging metadata confirmed the expected loyalty program/member/ledger columns. The new stable, search-path-empty function grants only a scoped projection through the existing random card capability and excludes staff IDs, receipt references, purchase values and private adjustment notes. Catalog verification shows anon/authenticated execute grants; a synthetic invalid capability returns an empty history.
- Focused tests: 12 passed across `MenuLoyalty.test.tsx` and `service.test.ts`; TypeScript and production Vite build plus both output-safety checks passed. Existing large `model-viewer` chunk warning remains.
- Browser session recheck showed the available in-app tab is authenticated as Staging Manager. Native Edge remains minimized/inaccessible through supported computer controls; no genuine waiter, M3 owner, two-tenant, or unassigned-table RPC acceptance was performed. Browser/OS alert receipt and requested exact viewport screenshots remain open.
- Preserve `dist-build-check/` and `mock-menu-upload.png`. No production changes, merges, payments, paid AI, WhatsApp sends, backup/recovery or provider/DNS changes occurred.

## Verified checkpoint · 1 December 2026
- Commit `672d8c4cd7be1ae25c75ce4dad780a9a1f7d1c2a` is pushed to the isolated branch and is live as Cloudflare preview deployment `09cf75a7-0e7e-4f64-9cc5-0b0dde1499e2`; draft PR #58 remains open/unmerged.
- Migration `20261201125500_optional_customer_accounts` is applied only to isolated staging `xhmjsqpegnmexqasjuvr`. Metadata confirms own-user RLS for favorites, authenticated-only customer history and authenticated-only signed-in order submit.
- Customer favorites sync, optional email-link account, signed-in eligible order history and current-menu reorder are implemented. Four focused test files (10 tests), TypeScript, production build, build-safety checks and `git diff --check` passed. Preview account screen rendered; no email was sent and no authenticated customer session was used.
- Manager accepted/completed synthetic request `28741caf-5252-4382-b10f-df04ba0fbb6d`. Hidden customer menu still showed “Staff on the way” when observed; foreground reconciliation was not rechecked. No actual notification permission/delivery was observed.
- Live customer RLS, two-tenant principals, waiter-only unassigned-table denial, exact viewports and physical phone behavior remain open. Evidence: [customer retention checkpoint](evidence/2026-12-01-customer-retention.json).

## Verified checkpoint · 1 December 2026 · Milestone 4 retention
- Customer account sync/history/reorder remains implemented; the preview account route rendered. One user-authorized sign-in link was sent to their provided inbox and the user reported opening it, but the in-app browser still showed signed out. No authenticated customer acceptance is claimed.
- Staging migration `20261201132000_consume_duplicate_loyalty_code` replaces `loyalty_operate`: duplicate receipt conflict now invalidates the locked one-time code without changing balance. Catalog confirms security-definer, empty search path, anon execute denied and authenticated execute granted. No qualifying receipt or live concurrent redemption test was performed.
- Focused local checks passed: 6 tests across 2 files, TypeScript, production build and safety checks. Existing >500 kB chunk warning remains.
- After foregrounding the customer menu, its recent water status rows displayed Completed following manager completion of request `28741caf-5252-4382-b10f-df04ba0fbb6d`; the menu exposes no request ID for row-level correlation. No OS notification receipt.
- Authenticated two-tenant/read-write and waiter unassigned-table RPC gates, live customer authentication, exact viewport screenshots and physical-device behavior remain open. Evidence: [M4 loyalty safeguard](evidence/2026-12-01-m4-loyalty-duplicate-guard.json).

## Parked / Later
- Live customer Auth, two-tenant denials, direct unassigned-table RPC denial, foreground request reconciliation, actual browser/OS notification receipt, target viewport screenshots, physical-phone behavior, final POS billing and order-linked loyalty remain unverified or deferred.
- Keep PR #58 unmerged; do not change production, payments, paid AI, WhatsApp sending, DNS/Hostinger, R2 or backups.
