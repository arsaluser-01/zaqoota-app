# Next steps — Zaqoota Milestone 3

## Active
1. Complete two-tenant checks with the separate authenticated M3 owner principal; test tenant-scoped orders, sessions, staff assignments and menu reads/writes.
2. In a waiter-only session, verify assigned/unassigned table boundaries, service request accept/escalate/complete, staff-assisted order submission and attribution.
3. Inspect waiter, manager and composer layouts at approximately 390×844, 768×1024 and 1440×900 in hosted preview; physical-phone notifications remain user testing.
4. Keep PR #58 draft and unmerged; no production deploy or migration.

## Verified checkpoint · 30 November 2026
- Branch `codex/commercial-demo`, commit `8ad231567e0fa96e97c6d1c1dffecebf636580a4`, deployed as a successful Cloudflare Pages preview. Preview URL: https://codex-commercial-demo.zaqoota-app.pages.dev.
- Cloudflare reports preview branch include `codex/commercial-demo`, production branch `production`, production deployments disabled, and preview Supabase hostname `xhmjsqpegnmexqasjuvr.supabase.co`.
- Added role-gated fixed mobile waiter navigation and explicit opt-in browser alerts. Visible polling is 15 seconds and background tab polling is 60 seconds; notification delivery may be delayed or unsupported when the browser suspends the tab or the phone is locked.
- Hosted authenticated manager page survived refresh and showed Manager operations, the new browser alert option, polling cadence, active Table 1 session and accurate QR-enabled/no-session labels. Manager dispatch and existing staff-assisted batches were verified in the previous checkpoint.
- Focused tests: 8 across four files; TypeScript, Vite production build and build-safety checks passed. Existing large model-viewer chunk warning remains. No migration needed for this source-only increment.
- DineBills official pages describe bottom tabs, large targets, a visual table map, and table-side order/modifier flows; Zaqoota reused workflow patterns only. The named CentOps host was inaccessible in the research tool; WebSoln Labs' official site presents an agency rather than a comparable restaurant waiter product.
- Evidence: [manager preview evidence](evidence/2026-11-30-m3-manager-dispatch.json); add responsive hosted screenshots after waiter access and viewport inspection.

## Parked / Later
- Two-principal cross-tenant checks and distinct waiter acceptance/escalation/attribution are not verified. The manager's M3 URL query still resolved to Arsal Staging; that is UI-level evidence only.
- Exact mobile/tablet/desktop screenshots, physical-phone behavior, locked-phone alerts, WebSocket delivery, POS final billing and completed-order loyalty remain unverified or deferred.
- Preserve `dist-build-check/` and `mock-menu-upload.png`; keep PR #58 unmerged and production unchanged.
