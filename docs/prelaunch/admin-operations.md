# Admin operations upgrade — 13 November 2026

## Scope and verified state

Operational name remains Zaqoota. FoodLantern, domain purchase, DNS and production SMTP are deferred. Ordering, delivery, POS and payment gateways are not operational and are not added here. Production stays unchanged.

This feature is stacked on `fix/admin-navigation`, itself based on the existing Admin subscription PR #39. Both started from refreshed main and brought in required shared dependency ancestry. The MFA password-recovery fix is an independent branch. The tested staging build combines these changes with the previously reviewed #34–39 integration; do not deploy this feature branch alone against the strict media backend without #34/35's matching clients.

## Feature audit

| Capability | Before | This sprint |
|---|---|---|
| Operator-only access and MFA | Working backend and sign-in | Preserved; expired-session codes retained for reauthentication |
| Restaurant list/detail | Local component state; search and fixed 25-row pages | URL/history navigation, deep-link refresh, same-site return, search/filter persistence |
| Operations dashboard | Missing | Live counts, effective statuses, renewals, package distribution, capacity and recent actions |
| Search/filter/sort | Search only | Server-side name/code search, publication/effective-subscription filters, stable sort, 25-row paging |
| Package versions/custom limits | Working backend/forms | Reused, with explicit consequence confirmation and clearer section navigation |
| Agreement dates/renewals | Start-date assignment; immutable historical start and payment-derived renewal | Preserved; no arbitrary date or paid-period rewriting |
| Separate charges | Working subscription/setup/standard-model/photography charges | Preserved server pricing and explicit verification distinction |
| Receipt verification/idempotency | Working backend/request IDs | Preserved; real staging UI test confirms recording does not settle charges |
| Financial totals | Latest 100 history entries only | All-time outstanding, verified/unverified receipts and unallocated credit, independent of history truncation |
| Suspension/restoration/quotas | Working backend | Preserved and consequence confirmation added; restoration cannot buy time |
| Audit history | Immutable backend/latest 100 detail records | Preserved, with recent global actions and section navigation |
| MFA-enabled password reset | Password update attempted with AAL1 recovery session | Separate fix verifies existing TOTP, confirms AAL2, then updates; no MFA reset or bypass |
| Overdue aging/refunds/credit application | No reliable charge due date/correction UI | Remain unavailable; no fabricated overdue/revenue figures or automatic credit spending |
| Mobile/device acceptance | Prior partial evidence | Responsive source breakpoints retained; desktop light/dark verified. Browser viewport override did not take effect, so mobile visual and physical AR remain explicit acceptance limits |

## Reporting and security

Migration `20261113042317_admin_operations_reporting.sql` adds a private row projection plus three read-only public RPCs: `get_operator_dashboard`, `get_operator_restaurant_page`, and `get_operator_financial_totals`. Existing tables, pricing, agreements, payments, entitlement logic, owner policies and model approval are unchanged. Each public RPC checks `is_admin()` (registry membership + AAL2), pins an empty search path, revokes anonymous/service-role execution and grants only authenticated entry. Private projection remains non-executable by authenticated clients. Filters are bounded/allowlisted and SQL is static.

Effective status comes from the existing entitlement function, not stale stored `active` labels. Publication and effective access are separate. Counts of AR slots require available, unarchived, explicitly AR-enabled dishes with a matching approved active model. A null legacy limit is not reported as zero. All financial amounts are PKR integer paisa. Voided charges do not contribute outstanding balances; only verified allocations settle charges. Verified unallocated amounts remain credit. Charges and receipts are not sales/revenue, and AR slots do not include free model production.

Advisor results still flag intentional SECURITY DEFINER entry points and default-deny private RLS tables. Tests verify inner authorization; no security control was weakened to silence warnings. Leaked-password protection remains an existing settings warning and was not changed. A dedicated production operator account, separate from day-to-day owner identities, is recommended; no existing account assignments were changed.

## Evidence and staging

Preview: https://admin-sprint.zaqoota-staging-20261112.pages.dev/admin . Its backend is only staging `xhmjsqpegnmexqasjuvr`; the combined build guard and deployed-file byte comparisons exclude production references and privileged browser credentials. Production remains `abgyyzuhsupcsvroxpfs` with 22 hosted migrations and no billing/traffic schemas at the read-only check.

- Combined application regression suite: 205 tests, TypeScript and production build passed. Existing large main-bundle warning remains; no broad customer performance rewrite was undertaken.
- Reporting SQL passed on real local PostgreSQL and hosted staging: true total counts, 25+5 pagination with 30 rolled-back fixtures, stable name sort, publication/subscription filters, financial classification, invalid-filter rejection, anonymous/service-role/private-helper grants and AAL1/nonoperator denials. SQL identity simulation is distinct from actual browser Auth.
- Existing local subscription suite passed eight scenarios with real local TOTP, including quotas, concurrent payments/renewal application, idempotency, tenant denials, expiry/restoration and revocation. No production records were used.
- MFA recovery reproduced the real AAL1 rejection locally, rejected an incorrect existing TOTP, upgraded to AAL2 and verified new-password sign-in; the synthetic fixture password was restored. The founder enters all real passwords and MFA codes personally.
- Actual signed-in staging browser: old detail selection left URL unchanged; fixed Back/Forward, All restaurants/search/filter preservation and detail refresh passed. Invalid IDs show a recoverable error. Dashboard, combined filters/sort/search, empty state and both desktop themes passed. A synthetic Rs100 photography charge/receipt remained outstanding until explicit verification, then changed balances exactly once without altering renewal dates or credit. Package form/confirmation and preserved historical start were inspected without editing an active agreement.
- Full forced session-expiry/relogin browser cycle and physical mobile/iPhone acceptance remain unverified. Existing automatic access checks and backend session/MFA denial tests pass.

Detailed evidence/screenshots and final limitations are in the main workspace `.model-artifacts/admin-upgrade-20261113/`. Source-only tests and records are reviewable; private credentials, snapshots and MFA material are never committed.

## Release dependencies and rollback

1. Obtain approval for holds on automatic production builds before any main/production merges. Cloudflare Git production branch is `production`, automatic production builds remain enabled, and Preview includes only `main`. Vercel is Git-connected; review branches carry `deploymentEnabled=false`. No live hosting settings were changed.
2. Refresh the encrypted production-source backup at the approved release window, preserve/test the independent USB key and verify restore compatibility. Existing real R2 download/clean restore/USB verification passed; do not repeat destructive resets or change hosted migration history.
3. Reconcile the 22 hosted records and three tracked baseline migrations against actual schema/function definitions. Do not blindly `db push`, reset, repair or falsely mark missing migrations as executed. Retain archived provenance and apply only explicitly reviewed new SQL.
4. Coordinate #34 → #35 → #38 → #39, then this additive reporting migration, with matching traffic/media Edge functions, server-only ingress settings and frontend. The navigation fix follows #39; MFA reset is independent. #36/#37 remain separate inactive tooling/instructions. Source-only changes are not permission to trigger production hosting.
5. Test operator bootstrap/MFA, first restaurant's exact historical agreement/limits, receipt-versus-verification flow, owner editing, analytics, QR refresh and offered physical AR platforms before promotion. Existing restaurants are captured as legacy access at the billing cutover; never assign or suspend live agreements automatically. New unassigned restaurants cannot activate dishes; approve that onboarding behavior explicitly.
6. Preserve Vercel fallback and compatible frontend/function artifacts. Frontend rollback alone does not undo shared database enforcement. Reporting can be rolled back to the prior UI while leaving read-only RPCs inert; no data restoration is needed. Never drop billing/audit/payment tables or restore over financial history. Use approved forward corrections; public-asset protection/deletion and DNS are separate approvals.

Domain/email remain deferred decisions, not blockers for development or staging. Reliable external owner email is still a paid-onboarding gate until an approved sender/provider setup exists. Backup scheduling stays inactive per the user's explicit response; no paid runner, credential activation or alert integration was introduced. Commercial release still requires approved hosting eligibility and scoped production operations.

## Professional interface redesign — 13 November 2026

The existing PR now includes a scoped AdminShell and admin.css rather than changing the owner/customer theme system. A persistent olive sidebar, breadcrumb header, accessible mobile navigation, real KPI summaries, search/filter restaurant rows, versioned package cards and keyboard-accessible detail tabs replace the flat layout. Existing authentication, operator/MFA checks, request locks, confirmations, idempotency, backend functions and financial meanings remain unchanged. Detail panels remain mounted and navigation is disabled during a pending action so tab changes cannot discard an uncertain financial request. Mobile checks use the actual application in a 390px staging-only iframe (375px content after scrollbar), not a resized desktop image; this is responsive browser verification, not physical-device/AR acceptance. The test harness is not production application source. See release-consolidation.md for the current release hold, dependency order and approval scopes.
