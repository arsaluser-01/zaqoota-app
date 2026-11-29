# Zaqoota next steps

## Immediate objective
Finish the remaining Milestone 2 security gates with distinct authenticated principals; do not expand feature scope until they pass.

## Current environment
- Preview: https://codex-commercial-demo.zaqoota-app.pages.dev (current branch preview deployed successfully).
- Branch: `codex/commercial-demo`; latest pushed commit `0a61f2e39bec9d636363d1e368cf0a4341a6a9f0`; draft PR #58 remains open.
- Staging contains Arsal Staging, synthetic bilingual menu, six active tables, offer, bundle, recommendations and time-limited complimentary demo access; no payment recorded.
- Menu import Edge Function uses staging-pinned mock extraction. WhatsApp preview was verified; no message was sent.

## Remaining verification
- Owner dashboard and owner controls were previously verified. Current browser verification confirms the distinct waiter account sees only Table 1's assigned orders and no owner or manager controls.
- Manager-only role is not yet verified: the currently listed manager account shares its auth identity with the restaurant owner, and owner role takes precedence. A distinct manager-only principal is required.
- Cross-tenant isolation remains unverified through two real authenticated principals. Staging has four synthetic restaurant records and three owner principals; a second tenant sign-in has not been completed.
- Concurrent same-key submissions over distinct PostgreSQL connections now return one shared batch; changed-payload key reuse is rejected.
- Staging has no managed Realtime messages table; real Realtime delivery is unavailable. Waiters use scoped 15-second polling fallback.
- Physical-phone acceptance remains with the owner. No saved staff-order backend exists; defer staff-assisted ordering.

## Guardrails
- Staging only. No main merge, production deploy/database, real payment, paid AI, WhatsApp send, DNS/Hostinger, R2 or backup action.
