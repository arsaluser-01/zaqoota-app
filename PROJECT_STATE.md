# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-11-30T03:29:56+05:00
- Reviewed source baseline: c7b710161e2536731b668f70f9175daaa1d20dba
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · Milestone 3 staff-assisted ordering

- Worktree `.model-artifacts/commercial-demo`, branch `codex/commercial-demo`, head `c7b710161e2536731b668f70f9175daaa1d20dba`. Staff order source commit `df8d0fe54c2ea8a15ceba61c28214e57740d0309`; latest documentation checkpoint records deployment. Draft PR #58 is open and unmerged.
- Verified local method: Codex Node 24 plus installed project dependencies; `npm.cmd` unavailable. `scripts/dev-preflight.ps1` validates Node/package/test setup. Two focused staff tests, TypeScript and production build passed; existing large chunk warning remains.
- Staging migration `20261130100000_staff_assisted_ordering` applied. It adds staff attribution and authenticated restaurant-scoped catalog/order RPCs over existing central validation. ACL readback: anon cannot execute client RPCs; authenticated can; internal summary helper cannot be called by client roles.
- Synthetic staging restaurant `M3 Isolation Demo` (`94621038-d891-48c2-836d-c644ce2a3295`, code `5d725523`) has temporary no-payment preview capacity 1 dish/0 AR through 2026-12-06 UTC. One Rs 100 synthetic dish is saved and published. Hosted customer menu loaded and showed the dish at https://codex-commercial-demo.zaqoota-app.pages.dev/m/5d725523.
- Pages preview deployment `00eee5e7-5594-4253-b70f-fe325716be0d` succeeded for head `c7b7101` and aliases the protected preview URL. Project production branch is `production`, production deployment is disabled, and preview targets isolated Supabase staging. Hosted staff page renders, but workspace remained in its loading state on the signed-out browser session; no live staff order was created.
- Still unverified: manager/waiter authenticated order submission, confirmation, customer visibility, staff attribution, unauthorized table denial, two-principal tenant isolation and manager-only role. Physical phone, background audio, WebSocket Realtime, POS final billing and order-linked loyalty are incomplete or deferred. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- No production changes, merge, payment, paid AI, WhatsApp send, backup or recovery action occurred.

## Next
Complete the separate manager sign-in in the preview, then verify the assigned-table staff order lifecycle. Afterwards finish cross-tenant checks with distinct authenticated principals and continue the remaining Milestone 3 operations. Do not claim M2 security completion or full M3 completion until verified.
