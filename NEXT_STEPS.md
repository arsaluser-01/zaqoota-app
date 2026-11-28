# Zaqoota next steps

## Immediate objective
Finish authenticated owner and waiter checks on the protected commercial demo; do not expand feature scope.

## Current environment
- Preview: https://codex-commercial-demo.zaqoota-app.pages.dev (current branch preview deployed successfully).
- Branch: `codex/commercial-demo`; integration commit `ef27bb435b31096f70d53be91eee2e7a6c424079`; draft PR #58 remains open.
- Staging contains Arsal Staging, synthetic bilingual menu, six active tables, offer, bundle, recommendations and time-limited complimentary demo access; no payment recorded.
- Menu import Edge Function uses staging-pinned mock extraction. WhatsApp preview was verified; no message was sent.

## Remaining verification
- Owner sign-in: verify menu import mock UI, feedback dashboard, loyalty setup, owner staff controls and menu management.
- Separate waiter sign-in: verify assigned-table queue, request accept/complete, polling status updates, loyalty operations and limited role navigation.
- Staging has no managed Realtime messages table; real Realtime delivery is unavailable. Waiters use scoped 15-second polling fallback.
- Physical-phone acceptance remains with the owner. No saved staff-order backend exists; defer staff-assisted ordering.

## Guardrails
- Staging only. No main merge, production deploy/database, real payment, paid AI, WhatsApp send, DNS/Hostinger, R2 or backup action.
