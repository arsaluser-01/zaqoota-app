# Next steps — Zaqoota

## Active
1. Review the deployed Restaurant operations panel with a genuine Arsal Staging owner session. The available in-app session is manager-only; do not count local mock rendering or metadata as owner UI acceptance.
2. Capture supported 390×844, 768×1024 and 1440×900 analytics screenshots when the in-app/local browser can access the preview. Local IAB access timed out; opening the protected deployed branch reached a Cloudflare consent screen instead of the app. No screenshots were produced.
3. Continue legitimate authenticated two-tenant authorization checks and waiter denial for unassigned-table actions; do not simulate hosted identity through privileged SQL.
4. Complete signed-in customer favorites save/remove/persistence, second-context sync, private order history, current-price reorder, privacy and customer-only sign-out.
5. Verify request status refresh and actual foreground browser notification receipt; document hidden/locked-phone delivery limits.
6. Add offer/recommendation analytics only after reliable privacy-safe impression and acceptance events exist; do not infer attribution or revenue.
7. Keep PR #58 open/unmerged, production unchanged, and preserve `dist-build-check/` and `mock-menu-upload.png`.

## Verified this checkpoint · 1 December 2026
- Analytics status-breakdown staging migration applied; metadata retained authenticated-only execution and fixed empty search path.
- Read-only Arsal Staging 7/30-day aggregates matched the report definitions: 9 batches, 21 requests, 18 accepted-response samples averaging 11.6 minutes, one 5/5 feedback response, no loyalty ledger activity; top five dishes matched bounded order lines.
- Disposable PGlite authorization, date-window, empty-data and metric semantics fixture passed. Seven focused Vitest tests, TypeScript, production build and browser-output checks passed.
- No authenticated owner dashboard, responsive screenshot or physical device acceptance was available. Local in-app access timed out; Cloudflare returned a consent screen when opening the protected preview.

## Parked / Later
- Background/locked-phone notifications, private Realtime delivery, final POS billing and physical-phone acceptance remain open or deferred.
- Keep staging isolated; do not merge PR #58 or modify production. Preserve existing untracked work.
- No offer/recommendation conversion reporting until trustworthy impression/acceptance data can be captured.
