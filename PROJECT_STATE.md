# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-12-01T01:23:48+05:00
- Reviewed source baseline: a68c72a8cad731ca91c4da123fd2c373413ffd42
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · Milestone 3 security and Milestone 4 customer retention

- Worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; customer account application commit `672d8c4`, loyalty safeguard checkpoint `a68c72a`. Draft PR #58 remains open, draft and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Protected Cloudflare Pages preview: https://codex-commercial-demo.zaqoota-app.pages.dev. The current checked-in preview deployment before the loyalty safeguard is `09cf75a7-0e7e-4f64-9cc5-0b0dde1499e2` for `672d8c4`; new safeguard deployment is pending push. Preview config targets isolated Supabase staging `xhmjsqpegnmexqasjuvr`; production branch is `production`.
- Optional customer accounts, restaurant-scoped favorite sync, eligible signed-in order history and current-price reorder are implemented. Staging migration `20261201125500_optional_customer_accounts` was applied; the deployed preview account route rendered. No sign-in email was sent and no signed-in customer session was verified.
- Four focused test files passed (10 tests), TypeScript passed, production build and pre/post safety checks passed, and `git diff --check` passed. Existing large `model-viewer`/PDF chunks produce the known bundle-size warning.
- Hosted manager completed synthetic Table 1 “Ask for water” request `28741caf-5252-4382-b10f-df04ba0fbb6d`. The hidden customer tab still showed “Staff on the way” at observation; foreground reconciliation for that request was not rechecked. OS/browser notification and audible receipt were not verified.
- After returning the customer menu to the foreground, recent water request rows showed `Completed`; the menu does not expose row IDs, so no exact UUID-to-row correlation is claimed. The user opened the one authorized sign-in link, but the in-app account page still showed unsigned-in state.
- Loyalty duplicate-receipt handling now consumes the locked one-time code without changing balance; migration `20261201132000_consume_duplicate_loyalty_code` is applied to staging. Catalog verified security-definer/empty search path and authenticated-only execute. No paid receipt was fabricated; duplicate and concurrent redemption runtime behavior remains open.
- Authenticated customer favorites/history/reorder, two-tenant read/write isolation and waiter direct unassigned-table denial remain open. Available in-app sessions did not include the required independent principals; no privileged SQL impersonation was used. Actual duplicate-receipt/concurrent-redemption transactions, exact viewport screenshots, phone behavior and notification delivery remain unverified.
- No production, merge, payment, paid AI, WhatsApp send, backup/recovery, DNS, Hostinger or R2 operation occurred.

## Next

Verify customer Auth and order history with a real customer session when available; complete independent authenticated tenant/role checks and waiter-only RPC denial; retest the synthetic request after customer tab resumes; verify alerts and target viewports with supported contexts. Keep PR #58 open/unmerged and production unchanged.
