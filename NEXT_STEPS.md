# Zaqoota next steps

## Immediate objective
Complete Milestone 3 staff-assisted ordering on the isolated staging preview, then continue approved staff operations work.

## Current environment
- Worktree `.model-artifacts/commercial-demo`, branch `codex/commercial-demo`; staff-assisted code is pending commit.
- Protected preview: https://codex-commercial-demo.zaqoota-app.pages.dev. It serves the previous source until the feature checkpoint deploys.
- Staging tenant `M3 Isolation Demo` is published with one synthetic Rs 100 dish and temporary no-payment preview capacity (1 dish, 0 AR, expires 2026-12-06 UTC).
- Migration `20261130100000_staff_assisted_ordering` is applied; staff tabs currently show signed-out state.

## Remaining verification
- Test manager/waiter assignment-scoped submission, manager confirmation, customer status and staff attribution.
- Attempt cross-tenant read/write using two separately authenticated principals.
- Continue staff display names/onboarding, workload, activity, escalation and reassignment.
- Physical-phone testing, WebSocket Realtime, screen-off alerts, POS billing and order-linked loyalty remain unverified or outside this workflow.

## Guardrails
Staging only. No main merge, production, payment, paid AI, WhatsApp send, DNS/Hostinger, R2 or backup action.
