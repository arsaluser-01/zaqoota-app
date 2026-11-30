# Zaqoota project state

<!-- state-summary:start -->
- Verified snapshot: 2026-12-01; worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; application checkpoint `0251697`, pushed on the feature branch and deployed to the staging-only Pages preview.
- Production and main branch unchanged. PR #58 remains open/unmerged. Backup scheduling remains inactive.
<!-- state-summary:end -->

## Active work · Milestone 5 analytics and customer acceptance

- Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Customer authentication/account email display was personally verified after the callback fix. Do not repeat callback diagnosis or send another sign-in link. Favorites persistence/sync, private order history, current-price reorder and customer privacy remain open.
- Staging Auth redirect is fixed to the commercial preview menu route only; customer auth callback remains isolated from owner/staff authentication.
- Owner analytics migration `owner_operations_analytics_status_breakdown` was applied to staging project `xhmjsqpegnmexqasjuvr`. Metadata confirms SECURITY DEFINER, empty search_path, no anon EXECUTE, authenticated EXECUTE, and response sample/current accepted-state fields.
- Read-only Arsal Staging aggregates captured before the latest synthetic browser request match the report definitions for both 7 and 30 UTC days: 9 order batches (7 confirmed, 1 submitted, 1 cancelled), 21 service requests (18 completed, 3 pending), 18 valid acceptance samples averaging 11.6 minutes, one feedback response averaging 5/5, zero loyalty ledger events. Top five item quantities matched non-cancelled order lines. A later browser test added one pending synthetic Table 1 request; aggregates were not rerun afterward. These are database aggregate checks, not authenticated owner UI proof.
- Disposable PGlite fixture passed synthetic owner/admin positive access and anonymous/nonmember/manager/waiter/cross-tenant denials, 7/30-day windows, empty tenant, current states, unanswered-average exclusion, and cancelled/foreign/old-order exclusions. No production data was used.
- Seven focused parser/presentation tests passed; TypeScript, production build and both browser output-safety checks passed. Existing large model-viewer chunk warning remains.
- Hosted visual review reached the preview through the existing authenticated in-app manager session. `/owner` showed the restaurant setup screen for that manager identity, confirming it is not an owner session; owner analytics UI remains unverified. The manager operations page and public Table 1 menu were visually reviewed at the browser default viewport only; no 390×844, 768×1024 or 1440×900 captures are available. Visible synthetic menu dishes show “No photo” placeholders. Manager UI presents role, request counts, polling cadence, table assignment and workload.
- Offer/recommendation attribution was not added because reliable impression and accepted-recommendation events are absent. No revenue claims are calculated.
- Hosted browser check: one synthetic Call waiter request from Table 1 showed “Waiting for staff”; the manager queue showed one waiting request after reload, and the customer action was disabled while pending. This verifies saved status/manager visibility after reload and UI duplicate suppression only—not active polling, browser notification delivery, waiter behavior or Web Push. The synthetic request remains open in staging.
- Existing hosted waiter/customer, order and staff evidence remains as documented in the 27-point tracker. Two-principal authenticated tenant tests, direct waiter unassigned-table denial, live customer favorites/history/reorder, browser notification receipt and locked-phone delivery remain open.
- Cloudflare Pages deployment `e9e3aab9-f7fa-40df-9d27-e24490073c4e` succeeded for `0251697` at `https://e9e3aab9.zaqoota-app.pages.dev`; stable branch preview is `https://codex-commercial-demo.zaqoota-app.pages.dev`. Both are staging-only. No production, payment, paid AI, WhatsApp-send, backup, Hostinger, DNS or R2 operation occurred.

## Next

Complete genuine authenticated owner dashboard review and supported responsive captures when an owner session/browser is available. Keep other customer/security/notification gates open until directly verified. Maintain PR #58 open/unmerged and update staging preview evidence after branch deployment.
