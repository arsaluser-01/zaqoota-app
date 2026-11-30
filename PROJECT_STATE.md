# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-12-01T00:58:06+05:00
- Reviewed source baseline: 672d8c4cd7be1ae25c75ce4dad780a9a1f7d1c2a
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · Milestone 3 security and Milestone 4 customer retention

- Worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; application commit `672d8c4`. Draft PR #58 remains open, draft and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Cloudflare Pages preview deployment `09cf75a7-0e7e-4f64-9cc5-0b0dde1499e2` succeeded for full commit `672d8c4cd7be1ae25c75ce4dad780a9a1f7d1c2a`: https://codex-commercial-demo.zaqoota-app.pages.dev. Preview config targets isolated Supabase staging `xhmjsqpegnmexqasjuvr`; production branch is `production`.
- Optional customer accounts, restaurant-scoped favorite sync, eligible signed-in order history and current-price reorder are implemented. Staging migration `20261201125500_optional_customer_accounts` was applied; the deployed preview account route rendered. No sign-in email was sent and no signed-in customer session was verified.
- Four focused test files passed (10 tests), TypeScript passed, production build and pre/post safety checks passed, and `git diff --check` passed. Existing large `model-viewer`/PDF chunks produce the known bundle-size warning.
- Hosted manager completed synthetic Table 1 “Ask for water” request `28741caf-5252-4382-b10f-df04ba0fbb6d`. The hidden customer tab still showed “Staff on the way” at observation; foreground reconciliation for that request was not rechecked. OS/browser notification and audible receipt were not verified.
- Authenticated two-tenant read/write isolation and waiter direct unassigned-table denial remain open. Available in-app sessions did not include the required independent principals; no privileged SQL impersonation was used. Exact viewport screenshots, phone behavior, and linked customer-account history/reorder remain unverified in the hosted browser.
- No production, merge, payment, paid AI, WhatsApp send, backup/recovery, DNS, Hostinger or R2 operation occurred.

## Next

Verify customer Auth and order history with a real customer session when available; complete independent authenticated tenant/role checks and waiter-only RPC denial; retest the synthetic request after customer tab resumes; verify alerts and target viewports with supported contexts. Keep PR #58 open/unmerged and production unchanged.
