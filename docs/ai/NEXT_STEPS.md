# Next steps — Zaqoota Milestone 3

## Active

1. Sign in as the separate staging manager/waiter and verify the deployed staff-assisted ordering flow.
2. Verify the staff order flow using a separately authenticated manager/waiter: assigned table, submit, manager confirmation, customer visibility, locked pricing and attribution.
3. Complete cross-tenant denial checks with two distinct authenticated principals; do not use elevated SQL as proof of authenticated isolation.
4. Continue display names/onboarding, dynamic assignments, activity, workload, escalation, manager reassignment and notification constraints.

## Verified checkpoint

- Current source passed 2 focused staff tests, TypeScript and production build. Use `scripts/dev-preflight.ps1` and direct installed Node entry points; `npm.cmd` is unavailable.
- Staging migration `20261130100000_staff_assisted_ordering` is applied. Client RPCs are authenticated-only; the internal staff summary helper has no client execute grants.
- Synthetic `M3 Isolation Demo` is published with one Rs 100 dish and temporary staging-only capacity of 1 dish/0 AR through 2026-12-06 UTC. Menu: https://codex-commercial-demo.zaqoota-app.pages.dev/m/5d725523.
- Commit `df8d0fe54c2ea8a15ceba61c28214e57740d0309` deployed successfully. `/staff` rendered but stayed in its loading state; authenticated order verification remains pending.

## Parked / Later

- Physical-phone acceptance, background/screen-off audio, WebSocket Realtime (polling fallback remains), POS billing, loyalty order earning and remaining role/tenant security checks are incomplete or unverified.
- Preserve `dist-build-check/` and `mock-menu-upload.png`; do not merge PR #58 or change production.
