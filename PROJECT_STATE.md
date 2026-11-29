# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-11-29T07:47:25+05:00
- Reviewed source baseline: 56d74cbf8ff0f00c733a51e710e5c7e7bd604750
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Post-personal-testing refinement · 29 November 2026

- Active worktree: `.model-artifacts/commercial-demo`, branch `codex/commercial-demo`, Milestone 1 commit `769d5c1e15c8dd2b8de3785feea5ddc0f160a082`.
- Milestone 1 customer-menu refinement is implemented locally: compact menu header/navigation, offers separated into a clear Offers view, improved discount/bundle cards, accessible order-type choices, actionable bundle recommendations, and multiple private table-service request receipts.
- Owner mobile dashboard navigation now has scroll controls. Staff request state remains table-scoped and customer status lookup uses only unguessable receipt tokens; database/RLS/RPC were not changed.
- Focused Vitest: 20 tests across cart, offers, recommendations and service-token helpers passed. TypeScript passed. Production Vite build and both build-safety checks passed. Existing model-viewer chunk-size warning remains.
- Protected Cloudflare Pages preview alias `https://codex-commercial-demo.zaqoota-app.pages.dev` deployed successfully from the Milestone 1 commit (deployment `29890cfa-398c-43ce-8a2f-bb301436e2bb`); preview configuration remains pointed at staging Supabase. Draft PR #58 is updated.
- Hosted browser confirmed the compact menu/category navigation, Offers view with Chicken Tikka and Biryani & Mint Cooler, and order preview with the complete-meal replacement action. Staff route displayed owner-mode queue, one waiting bill request, table assignment controls and existing team roster; no request/account state changed. Preview left open at `/staff`.
- Preserve pre-existing untracked `dist-build-check/` and `mock-menu-upload.png`.
- No staging database, production, DNS, Hostinger, R2, backup, Vercel, payment or paid AI changes were made. Physical phone, independent waiter session, Realtime delivery and hosted checks remain unverified for this source.

## Release boundary

- Continue only on the isolated feature branch and protected Cloudflare preview when authorized. Do not merge to main, deploy production, apply hosted migrations, or modify staging data without specific approval.
