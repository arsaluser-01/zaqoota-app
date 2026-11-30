# Zaqoota next steps

## Immediate objective
Complete remaining Milestone 3 waiter operations and authenticated tenant/role checks on isolated staging.

## Current checkpoint
- Worktree `.model-artifacts/commercial-demo`, branch `codex/commercial-demo`, head `7d1f7dd48cd989d29b75f9a6e219bd7f39dc7585` (application commit `f41a908eb50fe96c8d6e3f207035ace636775786`).
- Protected preview: https://codex-commercial-demo.zaqoota-app.pages.dev, latest deployment `2f1a4537-ec62-4e7a-95e0-958b4e5680d1`; its docs commit has the same app bundle and targets isolated Supabase staging. Production branch is `production` and production deployments are disabled.
- Applied staff operations migrations: `20261129232646_staff_dispatch_profiles`, `20261130082254_staff_visual_catalog`, `20261130082307_staff_shift_assignments`.
- New increment: live manager floor summary, denser tableside catalog, tablet side-by-side ordering and a persistent mobile draft estimate/submit strip. Seven focused tests across four files, TypeScript, production build and bundle-safety passed.

## Remaining verification
1. Use a distinct authenticated M3 owner and waiter session for tenant isolation and waiter assignment checks; do not impersonate through elevated SQL.
2. Verify waiter service-request acceptance/escalation, assisted ordering and actor attribution through the hosted UI.
3. Inspect actual waiter screens at 390×844, 768×1024 and 1440×900; the available authenticated browser session is manager-only. Physical phone, locked-phone alerts and WebSocket delivery remain unverified.
4. Keep PR #58 draft and unmerged; no production or hosted data changes outside the existing synthetic staging authorization.

## Parked / Later
- Public competitor material found for DineBills; the specified CentOps Consulting host was not accessible to the research tool, and WebSoln Labs' official site describes a web agency rather than a restaurant waiter product.
- POS final billing and completed-order loyalty earning are not part of the verified central-order flow.
- Preparation notes are not supported by the central staff-order API; adding them requires a scoped schema/API change.
- Preserve `dist-build-check/` and `mock-menu-upload.png`.

## Guardrails
Staging only. No main merge, production changes, payments, paid AI, WhatsApp sends, DNS/Hostinger changes, R2 or backup work.
