# FoodLantern remediation checkpoint · 6 December 2026

**This is an interim acceptance matrix, not launch sign-off.** It reconciles the original 27 requirements against what was actually tested. PASS means the stated core behavior has evidence at the level listed; it does not imply additional device, role, or current-build checks passed. PARTIAL means there is evidence but at least one acceptance condition remains. BLOCKED means a required device, signed-in session or qualifying fixture is missing. DEFERRED means known outside this pass. A bug reproduced and resolved is recorded in its release/evidence; it is not counted as an unresolved failure merely because the latest hosted acceptance is pending.

**Totals:** 7 scoped passes, 16 partial, 3 blocked, 1 deferred. Full app CI at the pinned staging commit: **455 app tests across 80 files**, lint, build and continuity successful. These are automated checks, not hosted role or physical-device acceptance.

## Requirement-by-requirement

| # | Requirement | Status | Verified evidence and remaining check |
|---:|---|---|---|
| 1 | Offers and deals | PASS | Hosted historical: verified discounts/bundles separated from generic announcements; Urdu and keyboard checks. Genuine photos are a separate gap. |
| 2 | Dine-in checkout and order status | PARTIAL | Hosted Table 2 customer → waiter → manager lifecycle passed historically. Cart limits, idle-session behavior and status reliability passed locally and deployed. WhatsApp handoff and mobile acceptance are not the full dine-in pass; no POS billing. |
| 3 | Waiter, bill, water and assistance calls | PARTIAL | Historical foreground waiter/water flows observed. Current diner retry, receipt isolation and staff reconnect passed in simulated React; deployed. Full kind-by-kind, signed-in end-to-end and native alerts remain. |
| 4 | Water sizes and priced extras | PASS | Hosted historical optioned water and ice reached staff and the customer summary with the locked PKR 330 estimate. |
| 5 | Reusable variants and modifiers | PARTIAL | Exact arithmetic and optional/required behavior verified locally and staged; optioned hosted order and an owner draft previously passed. Manager role and signed-in reorder not proven on latest build. |
| 6 | Complete-your-meal recommendations | PARTIAL | Bundle eligibility and cart guard tested; on-demand fetching deployed. Cart repricing and bundle replacement preserve existing preparation instructions. Hosted request counts and recommendation attribution remain open. |
| 7 | Structured WhatsApp name, address and contact | DEFERRED | Existing review-and-handoff supports order type and notes. Structured details are not implemented or counted as accidentally omitted. |
| 8 | Compact language control | PASS | Historical hosted keyboard toggling and Urdu 360/390 desktop emulation passed, including scoped RTL and no horizontal overflow. Not an actual phone pass. |
| 9 | Separate selections, service requests and orders | PARTIAL | Table 2 lifecycle and read-only status passed historically. Current isolated database checks prevent a cart-only active table and keep real orders visible. Latest signed-in stage UI not run. |
| 10 | Loyalty tied to eligible completed purchase | BLOCKED | Local/data-definition guard evidence exists. No qualifying settled receipt; no paid or submitted order simulated as a qualifying purchase. Settled POS earning not connected. |
| 11 | Active table counts | PASS | Isolated PostgreSQL reproduced and fixed inflated staff queue/assigned waiter counts. Exact new functions deployed, without deleting legacy rows. Latest hosted visual view not claimed. |
| 12 | Manager assignment and workload | PARTIAL | Historical scoped behavior and current isolated manager/owner/waiter roles passed. Assign-if-empty guard staged; deliberate transfer remains separate. Current authorized manager UI still open. |
| 13 | Table activation and QR links | PARTIAL | Historical hosted Table 2 and malformed-route recovery; latest staged fixes keep print/download matched to the selected table and preserve the table from pasted same-site menu links. Software PNG decoding and isolated React passed; native phone scans and current hosted owner activation remain. |
| 14 | Staff display names | PASS | Historical hosted attribution showed waiter/manager names. Current isolated staff queue returns staff attribution and keeps prep notes out of guest summary. |
| 15 | Escalation and balancing | PARTIAL | Historical escalation/dispatch and current guarded manager recommendation verified at scoped levels. No continuous auto-balancing claim or full hosted availability/concurrency proof. |
| 16 | Audible/background alerts | BLOCKED | Foreground request/status observed; grouped arrivals, escalation classification and reconnect checks passed locally and deployed. Real browser/OS delivery, sound, screen lock and two-device behavior not proven. |
| 17 | Private feedback and optional review | PARTIAL | Ten focused tests cover rating-neutral optional reviews, safe retry, disabled collection and owner moderation; the test-only draft passed CI. Physical-device and signed-in hosted moderation remain open. |
| 18 | Loyalty earning and redemption | BLOCKED | Hosted card and enrollment state seen historically; eligible receipt, award, duplicate redemption and balances need an authorized qualifying fixture. |
| 19 | Category organization and featured dishes | PARTIAL | Historical category order/edit observed. Current owner menu updates stay with the selected restaurant; isolated tests passed and fix is staged. Deterministic featured rules exist; genuine dish imagery and account favorites across devices remain separate. |
| 20 | Customer favorites, order history and reorder | PARTIAL | Favorites, reorder feedback, and accurate history loading/retry are on protected staging. Genuine signed-in save/remove, cross-device sync, history and reordering remain open. |
| 21 | Owner navigation arrows | PARTIAL | Owner controls keep focus at horizontal scroll edges and announce the active page; verified locally and deployed. Signed-in keyboard and real touch checks remain open. |
| 22 | Menu hierarchy, density and promotions | PARTIAL | Offers separation and narrow desktop emulation passed. Visual review still needs genuine imagery and real devices; no launch certification. |
| 23 | Theme-consistent selectors | PARTIAL | Owner filter controls now have light/dark focus styles and larger touch targets; native dropdown rendering and the complete owner/admin matrix still need phone checks. |
| 24 | Analytics-informed recommendation priorities | PARTIAL | Deterministic eligibility verified. Analytics-based ranking/attribution is not connected or claimed. |
| 25 | Structured menu import and AI review | PASS | Hosted synthetic bilingual import and variants through owner review passed historically. AI extraction intentionally remains mocked in this scope. |
| 26 | Owner operations analytics | PARTIAL | Historical owner 7/30-day pages observed; latest context fix passed local slow-response and restaurant-switch checks and is on staging. Exact signed-in current-build retest still open. Not settled revenue. |
| 27 | Protected staging separate from production | PASS | Exact protected Cloudflare preview, staging branch and isolated Supabase were checked. No production changes in this remediation. |

## Separate pilot gates

- **Signed-in staging:** recheck designated manager, waiter, owner, and customer through genuine sessions. Isolated PostgreSQL and simulated role UI passed, but they do not replace authenticated staging browser acceptance. Existing staging orders and tenants remain untouched.
- **Phones and assets:** actual Android/iPhone QR-to-menu, touch/zoom, native AR and alert behavior, plus simultaneous guest devices. The 24-hour temporary demo window is not started; activate only when the founder is ready. Authentic dish media is still needed.
- **Recovery:** the full encrypted backup/restore rehearsal passed with disposable local Auth/Storage/PostgreSQL. Current authorized offsite backups, alert delivery, independent key custody and agreed recovery objectives are not verified. No live backup operation or schedule was enabled.
- **Commercial policy:** local demo access start/expiry and AR caps passed; operator MFA, commercial acceptance, eligible loyalty receipts, grace, payment and downgrade choices remain separate. No charges or subscription changes.
- **Release decision:** internal demo allowed; supervised demo only with curated menu and stated limitations. Controlled/unsupervised pilot and public launch are not approved by these results.

## Anchors

- [Protected staging](https://codex-commercial-demo.zaqoota-app.pages.dev) and [pinned source](https://github.com/arsaluser-01/zaqoota-app/commit/462f50ba3e4a6ac4289011a67003faf2ae23427d).
- [Hosted Table 2 lifecycle](evidence/2026-12-04-staging-table-two-lifecycle.json), [staff role rehearsal](https://github.com/arsaluser-01/zaqoota-app/pull/79), [assignment guard](https://github.com/arsaluser-01/zaqoota-app/pull/80), [staff alert grouping](https://github.com/arsaluser-01/zaqoota-app/pull/81), [staff reconnect](https://github.com/arsaluser-01/zaqoota-app/pull/82), [diner reconnect and owner analytics](https://github.com/arsaluser-01/zaqoota-app/pull/84), [favorites fix](https://github.com/arsaluser-01/zaqoota-app/pull/85).
- Recent staging fixes: [reorder feedback](https://github.com/arsaluser-01/zaqoota-app/pull/87), [owner navigation](https://github.com/arsaluser-01/zaqoota-app/pull/89), [owner menu filters](https://github.com/arsaluser-01/zaqoota-app/pull/90), [cart preparation notes](https://github.com/arsaluser-01/zaqoota-app/pull/91), [customer history recovery](https://github.com/arsaluser-01/zaqoota-app/pull/92), [owner menu switching](https://github.com/arsaluser-01/zaqoota-app/pull/93), [QR output](https://github.com/arsaluser-01/zaqoota-app/pull/94), and [pasted QR link entry](https://github.com/arsaluser-01/zaqoota-app/pull/95).
- Test-only drafts: [feedback flow](https://github.com/arsaluser-01/zaqoota-app/pull/88), [isolated recovery](https://github.com/arsaluser-01/zaqoota-app/pull/68), [native concurrent dining](https://github.com/arsaluser-01/zaqoota-app/pull/70), and [no-charge demo rules](https://github.com/arsaluser-01/zaqoota-app/pull/73).
