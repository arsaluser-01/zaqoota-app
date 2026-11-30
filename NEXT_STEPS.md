# Next steps — Zaqoota

## Active
1. Push source commit `b70706f` to `codex/commercial-demo`, verify the protected preview deployment, and update draft PR #58.
2. After separate approval, send one new staging customer sign-in link to the previously supplied test inbox; verify the stable preview callback, signed-in state, session storage and staff-session isolation. Do not send a second link without approval.
3. With a genuine customer session, test restaurant-scoped favorites across contexts, eligible order history, current-menu reorder, privacy against another customer and customer-only sign-out.
4. Complete authenticated two-tenant read/write checks and direct waiter unassigned-table RPC denial with legitimate distinct principals; never use management SQL to impersonate users.
5. Verify customer request status refresh, foreground browser notification receipt and duplicate suppression; retain background/locked-phone limitations.
6. Capture full responsive checks at 390×844, 768×1024 and 1440×900 when supported; physical-phone acceptance remains with the user.
7. Continue Milestone 4 optional-account, loyalty completion and recommendation-intelligence work without expanding production scope.

## Verified this checkpoint · 30 November 2026
- Code checkpoint `f3e3443` is deployed successfully to Cloudflare Pages preview (deployment `44dc33b3-d564-49fa-9742-1a0087e1c93f`) and targets isolated staging project `xhmjsqpegnmexqasjuvr`.
- Hosted waiter completed Table 1 call-waiter and water requests. The water request was escalated, dispatched by the manager to Staging Waiter, then accepted/completed by that waiter; history remained visible.
- Waiter submitted Table 1 Batch 8 (Mineral Water Test, 1.5 L, ice modifier, Rs 330) with a preparation note; manager confirmed it. Customer saw the confirmed line/price, not the note. Staff attribution showed Staging Waiter.
- Customer submitted a new synthetic bill request; customer side showed Waiting for staff. It remained absent from the waiter queue after the displayed polling interval, and the Edge window could not be activated for further investigation. Browser permission is enabled; notification receipt is not verified.
- Authenticated cross-tenant backend access and unassigned-table RPC denial remain open. Separate M3 owner browser is available but not used to impersonate.
- Responsive emulation confirmed 390px and 768px widths and 1440×900. Height was constrained to 692px on mobile/tablet, so requested full-height screenshots are still open. No physical-device claim.
- M4 device-local favorites are deployed and hosted-verified: saving Crispy Zinger Bites set Favorites to 1, and the Favorites filter showed that dish. The feature stores only on this device. Eleven focused tests across 3 files, TypeScript/build/safety checks passed. Large model-viewer warning remains.
- Two pre-existing untracked items remain preserved: `dist-build-check/` and `mock-menu-upload.png`.

## Parked / Later
- Reliable background/locked-phone notifications, WebSocket delivery, final POS billing, completed-order loyalty, and physical-phone acceptance remain open or deferred.
- Preserve `dist-build-check/` and `mock-menu-upload.png`; do not merge PR #58 or change production.
- Staging Auth URL Configuration may show a prior-cycle organization quota warning with restriction date 24 Dec 2026; confirm account usage separately if it affects staging access.
