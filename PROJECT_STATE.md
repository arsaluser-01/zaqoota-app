# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-11-29T07:43:24+05:00
- Reviewed source baseline: 56d74cbf8ff0f00c733a51e710e5c7e7bd604750
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Post-personal-testing refinement · 29 November 2026

- Active worktree: `.model-artifacts/commercial-demo`, branch `codex/commercial-demo`, base `8f9f14382f41386d67b7c47d4ce04498c565f1a2`.
- Milestone 1 customer-menu refinement is implemented locally: compact menu header/navigation, offers separated into a clear Offers view, improved discount/bundle cards, accessible order-type choices, actionable bundle recommendations, and multiple private table-service request receipts.
- Owner mobile dashboard navigation now has scroll controls. Staff request state remains table-scoped and customer status lookup uses only unguessable receipt tokens; database/RLS/RPC were not changed.
- Focused Vitest: 20 tests across cart, offers, recommendations and service-token helpers passed. TypeScript passed. Production Vite build and both build-safety checks passed. Existing model-viewer chunk-size warning remains.
- Existing Cloudflare preview is `https://codex-commercial-demo.zaqoota-app.pages.dev`; it still serves the prior source until the new commit is pushed and preview redeploy completes. The existing in-app staff tab showed owner-mode workspace, one waiting bill request, six active tables and existing waiter/manager roster; no request or account state was changed.
- Milestone 1 changes are committed locally; branch push, draft PR refresh and preview redeploy remain. Preserve pre-existing untracked `dist-build-check/` and `mock-menu-upload.png`.
- No staging database, production, DNS, Hostinger, R2, backup, Vercel, payment or paid AI changes were made. Physical phone, independent waiter session, Realtime delivery and hosted checks remain unverified for this source.

## Release boundary

- Continue only on the isolated feature branch and protected Cloudflare preview when authorized. Do not merge to main, deploy production, apply hosted migrations, or modify staging data without specific approval.
