# Next steps — Zaqoota Milestone 3

## Active
1. Complete two-tenant checks with the separate authenticated M3 owner principal; test tenant-scoped orders, sessions, staff assignments and menu reads/writes.
2. In a waiter-only session, verify assigned/unassigned table boundaries, service request accept/escalate/complete, staff-assisted order submission and attribution.
3. Inspect waiter, manager and composer layouts at approximately 390×844, 768×1024 and 1440×900; this turn verified the hosted manager page only at the available in-app viewport. Physical-phone notifications remain user testing.
4. Keep PR #58 draft and unmerged; no production deploy or migration.

## Verified checkpoint · 30 November 2026
- Branch `codex/commercial-demo`, head `7d1f7dd48cd989d29b75f9a6e219bd7f39dc7585` (application commit `f41a908eb50fe96c8d6e3f207035ace636775786`), deployed as successful Cloudflare Pages preview `2f1a4537-ec62-4e7a-95e0-958b4e5680d1`. Preview URL: https://codex-commercial-demo.zaqoota-app.pages.dev.
- Cloudflare reports preview branch include `codex/commercial-demo`, production branch `production`, production deployments disabled, and preview Supabase hostname `xhmjsqpegnmexqasjuvr.supabase.co`.
- Added role-gated fixed mobile waiter navigation and explicit opt-in browser alerts. Visible polling is 15 seconds and background tab polling is 60 seconds; notification delivery may be delayed or unsupported when the browser suspends the tab or the phone is locked.
- Hosted authenticated manager page survived refresh and showed Manager operations, the new browser alert option, polling cadence, active Table 1 session and accurate QR-enabled/no-session labels. Manager dispatch and existing staff-assisted batches were verified in the previous checkpoint.
- Latest source increment adds live floor counts (active sessions, QR-ready, requests and unassigned tables), tablet side-by-side ordering and a mobile draft estimate/submit strip. Seven focused tests across four files, TypeScript, Vite build and output safety passed. The manager-only preview reloaded successfully and showed Active 1, QR ready 6, Unassigned 5, Open requests 0. A local Rs 320 draft was removed without submission. No migration was needed.
- DineBills official pages describe bottom tabs, large targets, a visual table map, and table-side order/modifier flows; Zaqoota reused workflow patterns only. The named CentOps host was inaccessible in the research tool; WebSoln Labs' official site presents an agency rather than a comparable restaurant waiter product.
- Evidence: [manager preview evidence](evidence/2026-11-30-m3-manager-dispatch.json); add responsive hosted screenshots after waiter access and viewport inspection.

## Parked / Later
- Two-principal cross-tenant checks and distinct waiter acceptance/escalation/attribution are not verified. The manager's M3 URL query still resolved to Arsal Staging; that is UI-level evidence only.
- Exact requested viewport screenshots, separate waiter and second-owner authorization, physical-phone behavior, locked-phone alerts, WebSocket delivery, POS final billing and completed-order loyalty remain unverified or deferred.
- Preserve `dist-build-check/` and `mock-menu-upload.png`; keep PR #58 unmerged and production unchanged.
