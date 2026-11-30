# Next steps — Zaqoota

## Active
1. Review `/owner` Analytics in a genuine Arsal Staging owner session. The preview is reachable through an existing manager session, but `/owner` for that identity shows restaurant setup; do not count it as owner access.
2. Owner Analytics and waiter-only responsive views still need an authorized role session. Customer menu and manager workspace were captured in the in-app browser at 390×844, 768×1024 and 1440×900; no physical-phone acceptance is claimed.
3. Continue legitimate authenticated two-tenant authorization checks and waiter denial for unassigned-table actions; do not simulate hosted identity through privileged SQL.
4. Complete signed-in customer favorites save/remove/persistence, second-context sync, private order history, current-price reorder, privacy and customer-only sign-out when a valid signed-in customer context is available. Current IAB account tab is signed out; do not send another email without demonstrated need.
5. Verify actual foreground browser notification receipt and sound with a browser that exposes the Notification API. Current page inspection reports no Notification API; opt-in remained visible and no permission or delivery was observed. Request status appeared after manager/customer tab return without a reload, but Realtime and polling were not isolated. Locked-phone delivery remains unverified.
6. Add offer/recommendation analytics only after reliable privacy-safe impression and acceptance events exist; do not infer attribution or revenue.
7. Keep PR #58 open/unmerged, production unchanged, and preserve `dist-build-check/` and `mock-menu-upload.png`.

## Verified this checkpoint · 1 December 2026
- Analytics status-breakdown staging migration applied; metadata retained authenticated-only execution and fixed empty search path.
- Read-only Arsal Staging 7/30-day aggregates matched the report definitions: 9 batches, 21 requests, 18 accepted-response samples averaging 11.6 minutes, one 5/5 feedback response, no loyalty ledger activity; top five dishes matched bounded order lines.
- Disposable PGlite authorization, date-window, empty-data and metric semantics fixture passed. Seven focused Vitest tests, TypeScript, production build and browser-output checks passed.
- Preview access succeeded through the manager session. Fresh synthetic request `8c61b55e-f39c-4495-8718-436cff5932bc` appeared in the already-open manager queue without reload, was accepted/completed, and showed Completed when the customer tab returned to foreground. Duplicate action was disabled while pending. Existing responsive browser captures at 390×844, 768×1024 and 1440×900 remain accepted; no owner/waiter session or physical-device acceptance was available.

## Parked / Later
- Background/locked-phone notifications, private Realtime delivery, final POS billing and physical-phone acceptance remain open or deferred.
- Keep staging isolated; do not merge PR #58 or modify production. Preserve existing untracked work.
- No offer/recommendation conversion reporting until trustworthy impression/acceptance data can be captured.
