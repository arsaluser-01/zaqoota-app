# Zaqoota next steps

## Immediate objective
Finish authenticated owner and waiter checks on the protected commercial demo; do not expand feature scope.

## Current environment
- Preview: https://codex-commercial-demo.zaqoota-app.pages.dev
- Branch: `codex/commercial-demo`; isolated worktree `.model-artifacts/commercial-demo`.
- Staging contains Arsal Staging, synthetic bilingual menu, six tables, offer, bundle, recommendations and time-limited complimentary demo access; no payment recorded.
- Menu import Edge Function uses staging-pinned mock extraction. WhatsApp preview is configured but no message was sent.

## Remaining verification
- Push current integrated source and verify the updated Cloudflare preview build.
- Owner sign-in: verify menu import mock UI, feedback dashboard, loyalty setup, owner staff controls and menu management.
- Separate waiter sign-in: verify assigned-table queue, request accept/complete, polling status updates, loyalty operations and limited role navigation.
- Realtime broadcast and physical-phone acceptance remain unverified; waiters use the existing 15-second scoped polling fallback.
- No saved staff-order backend exists; defer staff-assisted ordering.

## Guardrails
- Staging only. No main merge, production deploy/database, real payment, paid AI, WhatsApp send, DNS/Hostinger, R2 or backup action.
