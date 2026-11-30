# Next steps — Zaqoota

## Active
1. Complete authenticated two-tenant backend read/write tests with the existing waiter and M3-owner principals; never use management SQL to impersonate users.
2. Attempt a direct unassigned-table action using the authenticated waiter through an ordinary-user API/client; document the denial or fix a confirmed defect.
3. Recover access to the authenticated waiter window and resolve the outstanding synthetic bill request; investigate why it remained absent from the waiter queue after the displayed polling interval, then verify foreground notification receipt if available.
4. Capture full responsive checks for the waiter workspace at 390×844, 768×1024 and 1440×900 when the browser canvas supports those heights; physical-phone and locked-screen checks remain user acceptance.
5. Keep PR #58 draft/unmerged; its latest integrated application commit is deployed to the protected staging preview.
6. Continue Milestone 4 optional-account, loyalty completion and recommendation-intelligence requirements without expanding production scope.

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
