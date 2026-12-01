# Zaqoota project state

<!-- state-summary:start -->
- Verified snapshot: 2026-12-01; active worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; latest stable source checkpoint before the temporary diagnostic was `e57b5ab`.
- A temporary fixed-purpose authorization page was deployed to the protected branch preview as commit `7f9221f`. It was removed after the owner checks; cleanup was pushed in `ce4de50`. The clean preview deployment is active and the route was confirmed absent in the authenticated browser. No database, production or main-branch changes were made. PR #58 remains open, draft and unmerged.
<!-- state-summary:end -->

## Active work · Milestone 5 commercial acceptance and pilot closeout

- Owner navigation review: the overview now links to live operations for the selected restaurant, and the existing owner-role workspace has a return link to `/owner`. Customer account entry and customer-only sign-out already exist; the customer auth client remains separate. This code change passed TypeScript and production build, but the updated hosted interaction has not been browser-checked. The direct waiter authorization test remains unverified because the Edge waiter window is minimized and the computer-use tool could not establish its active URL.

- Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Customer sign-in and account email display were personally verified after the callback fix. Do not repeat callback diagnosis or send another email. Favorites persistence/sync, private order history, current-price reorder, customer privacy and sign-out isolation remain open.
- Staging customer redirect remains restricted to the commercial preview menu route. Customer callback handling remains isolated from staff/owner auth.
- Owner Analytics is now hosted-verified in authenticated Arsal Staging and M3 owner sessions. Arsal owner switched between 7 days (25 Nov–1 Dec UTC) and 30 days (2 Nov–1 Dec UTC). Live Arsal snapshot: 29 menu opens, 4 dish views, 9 current order batches (1 submitted, 7 confirmed, 1 cancelled), 23 requests (3 awaiting, 20 completed), feedback 1 at 5/5, loyalty 0, and 20 accepted response samples averaging 10.9 minutes. Labels correctly distinguish recorded activity and order states from unique customers, POS bills and settled revenue.
- Arsal owner floor view showed 7 tables; Staging Waiter was assigned Tables 1–2, Tables 3–7 unassigned. The authenticated waiter workspace showed only Tables 1–2 and no owner/manager controls, including when its URL carried the M3 tenant ID. This is role-scoped UI evidence, not a direct attempted cross-tenant or unassigned-table RPC denial.
- Live authenticated backend checks through the ordinary app client: Arsal Staging owner read its own service queue (PASS) and M3 Isolation Demo queue returned explicit `42501` (DENIED); M3 owner read its own queue (PASS) and Arsal queue returned explicit `42501` (DENIED). No response records were rendered or logged. These checks establish the staff-queue tenant boundary, not every private table or analytics query.
- Waiter backend checks remain open. The temporary diagnostic was opened in an Edge window sharing the existing waiter browser profile, but browser input interrupted the click before results were available. No waiter result is claimed; direct Table 3 server denial and waiter cross-tenant denial were not confirmed. The diagnostic's Table 3 probe passes empty lines and the reviewed RPC checks assignment before validation/write, but that probe was not run.
- Foreground polling and status return have been observed in earlier hosted workflows. No OS notification delivery or audible alert was observed in this pass. Locked-phone/background delivery is not guaranteed. Customer-to-manager request lifecycle was already demonstrated; do not generate more requests to repeat it.
- Important pilot gaps: direct waiter table denial, customer account acceptance beyond sign-in, actual notification receipt, physical-phone acceptance and genuine menu-photo coverage. Existing synthetic dishes include “No photo” placeholders. POS remains final bill authority; WhatsApp remains review-and-handoff; no paid AI or real WhatsApp send was used.
- Existing evidence includes owner analytics migration `owner_operations_analytics_status_breakdown`, applied to staging project `xhmjsqpegnmexqasjuvr`, and prior SQL/PGlite results. Do not repeat successful fixtures absent relevant code changes.

## Five-milestone closeout status

- M1 — Customer menu, service requests and offers are implemented; prior browser layout checks are accepted. Real-device acceptance and genuine menu photography remain open.
- M2 — Central ordering, pricing snapshots, variants/modifiers and structured import are implemented with prior hosted order evidence. Direct hosted cross-tenant and unassigned-waiter backend denial remain open.
- M3 — Staff workspace, assignments, escalation and assisted orders are implemented; authenticated owner/waiter views are demonstrated. Direct unauthorized RPC denial and actual alert delivery remain open.
- M4 — Feedback, loyalty, recommendations, multilingual menus and customer accounts are implemented; customer sign-in was personally confirmed. Favorites/history/reorder/privacy workflows remain unaccepted.
- M5 — Owner Analytics is hosted-verified for Arsal and M3 owner sessions at 7/30 days. Metrics are labeled honestly; direct tenant authorization remains an essential pilot gate.
- Commercial stance — Zaqoota differentiates through visual food presentation, bilingual interactive menus, meal customization, workload-aware staff service and repeat visits. Prioritize real dish photos and concise restaurant workflows. Demo ordering as an estimate, WhatsApp as a handoff, and mock AI as mock; the restaurant POS remains final billing authority. These five milestones are implementation checkpoints, not release acceptance; no sixth milestone is started.
## Next

Complete only the remaining high-value pilot gates: run the existing fixed diagnostic in the authenticated Arsal waiter session to verify assigned Table 1, cross-tenant denial and unassigned Table 3 denial; customer favorites/history/reorder/privacy if an existing authorized session is available; and actual foreground notification receipt if the browser supports it. The temporary route has been removed from the final application checkpoint. If waiter testing is still needed, restore the same constrained diagnostic only for a new staging preview checkpoint. Keep PR #58 open/unmerged and all staging data synthetic. No production, payment, paid-service, WhatsApp-send, backup, Hostinger, DNS or R2 operation occurred.

