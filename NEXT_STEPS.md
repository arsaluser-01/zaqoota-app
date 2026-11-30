# Next steps — Zaqoota

## Active
1. Complete authenticated two-tenant backend read/write tests with the existing waiter and M3-owner principals; never use management SQL to impersonate users.
2. Attempt a direct unassigned-table action using the authenticated waiter through an ordinary-user API/client; document the denial or fix a confirmed defect.
3. Observe the outstanding synthetic bill request after waiter polling, verify actual foreground notification delivery if available, then accept/complete it and confirm persistent history.
4. Capture full responsive checks for the waiter workspace at 390×844, 768×1024 and 1440×900 when the browser canvas supports those heights; physical-phone and locked-screen checks remain user acceptance.
5. Review, commit and push the customer-local favorites slice to the existing preview branch; keep PR #58 draft/unmerged and verify only the protected staging preview.
6. Continue Milestone 4 optional-account, loyalty completion and recommendation-intelligence requirements without expanding production scope.

## Verified this checkpoint · 30 November 2026
- Existing code checkpoint `8907d5c`; prior application deployment `e48dbfb` remains the only verified deployed revision.
- Hosted waiter completed Table 1 call-waiter and water requests. The water request was escalated, dispatched by the manager to Staging Waiter, then accepted/completed by that waiter; history remained visible.
- Waiter submitted Table 1 Batch 8 (Mineral Water Test, 1.5 L, ice modifier, Rs 330) with a preparation note; manager confirmed it. Customer saw the confirmed line/price, not the note. Staff attribution showed Staging Waiter.
- Customer submitted a new synthetic bill request; customer side showed Waiting for staff. Waiter screen had not refreshed within the observed short interval. Browser permission is enabled; notification receipt is not verified.
- Authenticated cross-tenant backend access and unassigned-table RPC denial remain open. Separate M3 owner browser is available but not used to impersonate.
- Responsive emulation confirmed 390px and 768px widths and 1440×900. Height was constrained to 692px on mobile/tablet, so requested full-height screenshots are still open. No physical-device claim.
- New uncommitted M4 device-local favorites implementation: 11 focused tests passed, TypeScript/build/safety checks passed. No migration or deployment. Large model-viewer warning remains.

## Parked / Later
- Reliable background/locked-phone notifications, WebSocket delivery, final POS billing, completed-order loyalty, and physical-phone acceptance remain open or deferred.
- Preserve `dist-build-check/` and `mock-menu-upload.png`; do not merge PR #58 or change production.
