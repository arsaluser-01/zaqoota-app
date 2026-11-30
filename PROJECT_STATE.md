# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-12-01
- Active worktree: `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; application source checkpoint `8de38b61552e9cde7c93a3e556e994f4872ce94a`; docs-only follow-up `f598cc41c1daa10c653750eb6dc746302e34170d`.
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
- The feature branch is pushed. Cloudflare Pages preview deployment `409e7b43-46ad-4b1a-8b99-f75912e3d21a` succeeded for docs-only branch head `f598cc4` (application code is unchanged from `8de38b6`); stable preview is `https://codex-commercial-demo.zaqoota-app.pages.dev`. Live Pages settings confirm the preview Supabase URL is staging and the production branch remains `production` with a separate Supabase project. The in-app browser had a manager session at owner onboarding, not an owner account; new analytics UI/data remains unverified in an owner session.
- No production write, merge, payment, paid AI, real WhatsApp send, backup/recovery, DNS, Hostinger or R2 operation occurred.

## Next

Verify the deployed owner Analytics page with a genuine owner session. Continue customer account data and security acceptance only in legitimate authenticated contexts; keep unavailable tests open rather than simulating identity through management SQL. Maintain PR #58 open/unmerged and the original 27-point tracker.
