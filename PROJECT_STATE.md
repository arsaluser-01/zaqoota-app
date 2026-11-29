# Zaqoota project state

## Active work · Milestone 3 staff-assisted ordering

- Worktree: `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; base commit `f898ac018ff80dbd95cdb85473e03c291520f74c`. Staff-assisted ordering source and migration are committed and pushed at `df8d0fe54c2ea8a15ceba61c28214e57740d0309`; preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Reliable local checks use the Codex-bundled Node 24 executable and installed project dependencies. `npm.cmd` is unavailable; `scripts/dev-preflight.ps1` validates the project root, Node engine, package manager/lockfile, Vitest and TypeScript. Focused staff tests (2), TypeScript and production build passed for current source; build retains the existing large-chunk warning.
- Staging Supabase `xhmjsqpegnmexqasjuvr`: migration `20261130100000_staff_assisted_ordering` applied. It adds staff attribution, restaurant-scoped catalog access and staff order submission through the existing central pricing/idempotency path. Read-only ACL check: anon cannot execute the client RPCs; authenticated can; internal staff summary helper cannot be executed by anon/authenticated.
- Synthetic tenant `M3 Isolation Demo` (`94621038-d891-48c2-836d-c644ce2a3295`, public code `5d725523`) has a temporary no-payment preview entitlement for 1 dish/0 AR through 6 December 2026 UTC. One synthetic Rs 100 dish is saved and the menu is published at `https://codex-commercial-demo.zaqoota-app.pages.dev/m/5d725523`; QR setup shows the preview origin.
- Cloudflare preview deployment `d818e8f5-21d5-446f-9dc6-0dc205b885d1` succeeded for this commit; Pages production branch is `production`, production deployments are disabled, and this preview targets staging. The deployed `/staff` page rendered but remained on “Loading your service workspace”; no staff order or tenant-isolation test has completed. Manager owner-overlap was identified and a distinct synthetic principal was prepared, but manager-only hosted verification is not currently complete.
- No production change, merge, payment, paid AI, WhatsApp send, backup or recovery action occurred.

## Next

Draft PR #58 is updated. Authenticate a distinct manager/waiter principal in the preview and test one assigned-table staff order, confirmation, customer visibility and attribution. Complete cross-tenant checks only through two distinct authenticated principals. Continue remaining Milestone 3 items after the staff-assisted vertical slice is verified; do not claim M2 security completion or full M3 completion prematurely.
