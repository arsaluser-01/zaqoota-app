# Next steps — Zaqoota

## Active
1. Complete direct authenticated staging authorization evidence with two tenant owners and a waiter target outside Tables 1–2. Do not use privileged SQL to impersonate users or extract browser credentials. The current app UI returns only authorized targets; use a supported authenticated test client if available.
2. Customer account: sign-in and email display are personally verified. Keep favorites persistence/sync, private order history, current-price reorder, customer privacy and sign-out isolation open until actual customer sessions exercise them.
3. Verify actual foreground browser notification receipt only in a browser with a supported Notification API. Existing polling/status behavior is not proof of OS alert delivery; locked-phone delivery remains unverified.
4. Prepare a controlled restaurant demo using the verified customer-to-staff flow and owner analytics. Label POS billing, background alerts and unverified account features as limitations; address missing synthetic menu photos before a commercial presentation.
5. Keep draft PR #58 open/unmerged, staging isolated, and preserve `dist-build-check/` and `mock-menu-upload.png`.

## Verified this checkpoint · 1 December 2026
- Authenticated Arsal Staging owner Analytics loaded at 7 and 30 UTC day ranges. The live page showed recorded menu/dish activity and bounded order, service, feedback, loyalty and response metrics with explicit POS/revenue caveats.
- Authenticated M3 owner Analytics was already verified for both ranges. The Arsal owner floor view showed seven tables and the waiter assigned to Tables 1–2; the authenticated waiter view exposed only Tables 1–2, even with an M3 restaurant ID in the route. This is role-scoped UI evidence, not direct server rejection evidence.
- Prior disposable PGlite authorization/date-window/empty-state fixture and focused analytics tests/build remain valid. Direct hosted two-principal denial and direct unassigned-table RPC rejection are still open.
- Existing synthetic customer request workflow was already demonstrated; no new requests were created. No notification receipt, physical-phone testing, customer favorites/history/reorder or production action occurred in this checkpoint.

## Commercial demonstration path
1. Owner: open `/owner` → Analytics; show 7/30-day activity and explain that orders are not settled sales.
2. Customer: open `https://codex-commercial-demo.zaqoota-app.pages.dev/m/fdf1f480?t=1`; demonstrate menu discovery, a customization, an offer/bundle and bilingual switching. Use only synthetic staging data.
3. Staff: open `/staff`; show the role-appropriate workspace and assigned-table view. The Table 1 request lifecycle was already demonstrated; do not create another request for the demo.
4. Label AI extraction as mock, WhatsApp as review-and-handoff, and browser polling as foreground-only. Do not claim guaranteed alerts, POS settlement or physical-phone acceptance.
5. Before commercial presentation, replace synthetic “No photo” placeholders with legitimate restaurant photography and review the menu at real phone size.
## Parked / Later
- Reliable background/locked-phone notifications, Web Push, final POS billing, recommendation attribution, physical-phone acceptance and genuine menu photos.
- Do not merge PR #58 or modify production. No staging migration was applied in this checkpoint.
