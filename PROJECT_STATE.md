# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-12-01
- Active worktree: `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; latest committed checkpoint before this change `aafaafd`.
- Production release: prior approval/evidence remains separate from this staging-only work. No production change or release action in this checkpoint.
- Backup scheduling: inactive.
<!-- state-summary:end -->

## Active work · Milestone 5 analytics and customer acceptance

- Draft PR #58 remains open and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Customer sign-in and account display: the user personally confirms the post-fix staging link opened Zaqoota and the account page displayed the correct signed-in email. Do not repeat callback diagnosis or send another link. The currently available in-app `/account` tab is a separate signed-out context; favorites, history, reorder, cross-context sync and sign-out isolation remain unverified.
- Staging Auth redirect is limited to the fixed commercial preview menu route; production Auth was not changed. Callback handling remains isolated from owner/staff sign-in.
- Milestone 5 owner operations analytics is implemented locally and migration `20261201180000_owner_operations_analytics.sql` was applied to staging project `xhmjsqpegnmexqasjuvr`. The bounded RPC returns order batch states, non-cancelled ordered dish quantities, request acceptance averages, feedback rating aggregates and loyalty award/redemption totals. It exposes no customer identities/comments and does not call order totals revenue.
- Staging catalog metadata confirmed referenced table/column names. RPC metadata confirmed SECURITY DEFINER, empty search_path, no `anon` EXECUTE, and `authenticated` EXECUTE. Authenticated owner dashboard rendering and live data shape are not yet verified.
- Focused analytics parser tests: 4 passed. TypeScript passed. Production build and browser-output safety checks passed. No local PostgreSQL/PGlite runner was available, so the local SQL fixture was not run.
- Existing menu-event analytics remains and now has a restaurant-operations companion panel in the owner Analytics tab. Deterministic prompts explain their source and suggested action; no AI-generated predictions or fabricated metrics.
- Customer favorites persistence/history/reorder/privacy, two-principal tenant isolation, direct waiter unassigned-table denial, actual notification receipt, full-height responsive captures and physical-phone acceptance remain open. Background/locked-phone notification delivery is not guaranteed.
- Current source changes are not yet committed or deployed. Existing protected Cloudflare preview is `https://codex-commercial-demo.zaqoota-app.pages.dev` and is staging-only.
- No production write, merge, payment, paid AI, real WhatsApp send, backup/recovery, DNS, Hostinger or R2 operation occurred.

## Next

Deploy the branch checkpoint to the protected preview, then verify the owner Analytics page with a genuine owner session. Continue the customer account data and security acceptance only in legitimate authenticated contexts; keep unavailable tests open rather than simulating identity through management SQL. Maintain PR #58 open/unmerged and the original 27-point tracker.
