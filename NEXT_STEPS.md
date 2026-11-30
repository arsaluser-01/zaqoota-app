# Zaqoota next steps

## Immediate objective
Complete remaining Milestone 3 waiter operations and authenticated tenant/role checks on isolated staging.

## Current checkpoint
- Worktree `.model-artifacts/commercial-demo`, branch `codex/commercial-demo`, commit `8ad231567e0fa96e97c6d1c1dffecebf636580a4`.
- Protected preview: https://codex-commercial-demo.zaqoota-app.pages.dev. The latest deployment is a Pages preview for `codex/commercial-demo` and targets isolated Supabase staging; production branch is `production` and production deployments are disabled.
- Applied staff operations migrations: `20261129232646_staff_dispatch_profiles`, `20261130082254_staff_visual_catalog`, `20261130082307_staff_shift_assignments`.
- New increment: role-gated waiter bottom navigation, opt-in browser notifications with explicit permission, and reduced hidden-tab polling. Focused 8 tests, TypeScript, production build and bundle safety checks passed.

## Remaining verification
1. Use a distinct authenticated M3 owner and waiter session for tenant isolation and waiter assignment checks; do not impersonate through elevated SQL.
2. Verify waiter service-request acceptance/escalation, assisted ordering and actor attribution through the hosted UI.
3. Inspect actual waiter screens at mobile/tablet/desktop widths; physical phone, locked-phone alerts and WebSocket notification delivery remain unverified.
4. Keep PR #58 draft and unmerged; no production or hosted data changes outside the existing synthetic staging authorization.

## Parked / Later
- Public competitor material found for DineBills; the specified CentOps Consulting host was not accessible to the research tool, and WebSoln Labs' official site describes a web agency rather than a restaurant waiter product.
- POS final billing and completed-order loyalty earning are not part of the verified central-order flow.
- Preserve `dist-build-check/` and `mock-menu-upload.png`.

## Guardrails
Staging only. No main merge, production changes, payments, paid AI, WhatsApp sends, DNS/Hostinger changes, R2 or backup work.
