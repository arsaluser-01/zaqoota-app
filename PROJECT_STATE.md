# Zaqoota project state

<!-- state-summary:start -->
- Verified snapshot: 2026-12-01; active worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; last application checkpoint `0251697`; acceptance status recorded on this feature branch.
- Production/main remain unchanged. Draft PR #58 remains open and unmerged. This pass made no application-code or database changes; no deployment of the current checkpoint was performed.
<!-- state-summary:end -->

## Active work · Milestone 5 commercial acceptance and pilot closeout

- Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Customer sign-in and account email display were personally verified after the callback fix. Do not repeat callback diagnosis or send another email. Favorites persistence/sync, private order history, current-price reorder, customer privacy and sign-out isolation remain open.
- Staging customer redirect remains restricted to the commercial preview menu route. Customer callback handling remains isolated from staff/owner auth.
- Owner Analytics is now hosted-verified in authenticated Arsal Staging and M3 owner sessions. Arsal owner switched between 7 days (25 Nov–1 Dec UTC) and 30 days (2 Nov–1 Dec UTC). Live Arsal snapshot: 29 menu opens, 4 dish views, 9 current order batches (1 submitted, 7 confirmed, 1 cancelled), 23 requests (3 awaiting, 20 completed), feedback 1 at 5/5, loyalty 0, and 20 accepted response samples averaging 10.9 minutes. Labels correctly distinguish recorded activity and order states from unique customers, POS bills and settled revenue.
- Arsal owner floor view showed 7 tables; Staging Waiter was assigned Tables 1–2, Tables 3–7 unassigned. The authenticated waiter workspace showed only Tables 1–2 and no owner/manager controls, including when its URL carried the M3 tenant ID. This is role-scoped UI evidence, not a direct attempted cross-tenant or unassigned-table RPC denial.
- Disposable PGlite authorization fixtures and prior owner analytics tests/build passed. Direct two-principal hosted backend read/write denial and waiter unassigned-table RPC denial remain open; the current application UI exposes only authorized targets and no safe direct authenticated-RPC test surface was available without extracting session credentials or bypassing the UI.
- Foreground polling and status return have been observed in earlier hosted workflows. No OS notification delivery or audible alert was observed in this pass. Locked-phone/background delivery is not guaranteed. Customer-to-manager request lifecycle was already demonstrated; do not generate more requests to repeat it.
- Important pilot gaps: customer account acceptance beyond sign-in, direct hosted authorization evidence, actual notification receipt, physical-phone acceptance, and real menu-photo coverage. Existing synthetic dishes include “No photo” placeholders. POS remains final bill authority; WhatsApp remains review-and-handoff; no paid AI or real WhatsApp send was used.
- Existing evidence includes owner analytics migration `owner_operations_analytics_status_breakdown`, applied to staging project `xhmjsqpegnmexqasjuvr`, and prior SQL/PGlite results. Do not repeat successful fixtures absent relevant code changes.

## Five-milestone closeout status

- M1 — Customer menu, service requests and offers are implemented; prior browser layout checks are accepted. Real-device acceptance and genuine menu photography remain open.
- M2 — Central ordering, pricing snapshots, variants/modifiers and structured import are implemented with prior hosted order evidence. Direct hosted cross-tenant and unassigned-waiter backend denial remain open.
- M3 — Staff workspace, assignments, escalation and assisted orders are implemented; authenticated owner/waiter views are demonstrated. Direct unauthorized RPC denial and actual alert delivery remain open.
- M4 — Feedback, loyalty, recommendations, multilingual menus and customer accounts are implemented; customer sign-in was personally confirmed. Favorites/history/reorder/privacy workflows remain unaccepted.
- M5 — Owner Analytics is hosted-verified for Arsal and M3 owner sessions at 7/30 days. Metrics are labeled honestly; direct tenant authorization remains an essential pilot gate.
- Commercial stance — Zaqoota differentiates through visual food presentation, bilingual interactive menus, meal customization, workload-aware staff service and repeat visits. Prioritize real dish photos and concise restaurant workflows. Demo ordering as an estimate, WhatsApp as a handoff, and mock AI as mock; the restaurant POS remains final billing authority. These five milestones are implementation checkpoints, not release acceptance; no sixth milestone is started.
## Next

Complete only the remaining high-value pilot gates: a supported authenticated backend authorization test for two distinct tenants and an unassigned waiter target; customer favorites/history/reorder/privacy if an existing authorized session is available; and actual foreground notification receipt if the browser supports it. Keep PR #58 open/unmerged and all staging data synthetic. No production, payment, paid-service, WhatsApp-send, backup, Hostinger, DNS or R2 operation occurred.
