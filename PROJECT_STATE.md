# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-11-30T20:24:49+05:00
- Reviewed source baseline: a0fb62d9519d0178ef14b42bfd9d91ee86b9fb02
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · Milestone 3 acceptance and Milestone 4

- Worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; head `a0fb62d9519d0178ef14b42bfd9d91ee86b9fb02`. Draft PR #58 is open, draft and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Cloudflare Pages preview deployment `f870cc9e-4355-40c6-b18d-2bedbf4542ab` succeeded for `a0fb62d`: https://codex-commercial-demo.zaqoota-app.pages.dev. Preview targets isolated Supabase staging `xhmjsqpegnmexqasjuvr`; Vercel PR check was skipped.
- Existing central ordering, dish-option/import, staff-ordering, assignments/dispatch, preparation-note and attribution migrations remain applied. No migration or staging data change was made this checkpoint.
- Waiter requests `af8a6d67-6df4-4d4a-8e4e-576bbe42fb2c` and `df59026d-b429-40dd-af8c-ff9bb70681fa` appeared after the suspended waiter page resumed. The fresh bill request was accepted/completed and customer status updated. No backend/query defect or OS/audible notification receipt was confirmed.
- Added a frontend queue guard and regression coverage for all four supported request kinds, including bill. Fixed “Complete your meal” replacement-bundle eligibility to require all loose bundle parts/quantities without options; the add-on path is unchanged.
- Twelve focused tests, TypeScript, production build and both build-safety checks passed; the existing large model-viewer chunk warning remains.
- Open security gates: genuine authenticated cross-tenant read/write matrix and direct unassigned-table waiter RPC denial. Current in-app staff tab is a manager; native Edge is minimized. No elevated SQL impersonation was used.
- Foreground browser/OS notification receipt, duplicate suppression, exact 390×844 / 768×1024 / 1440×900 screenshots and physical-phone behavior remain unverified. POS final billing and order-linked loyalty remain deferred.
- No production change, merge, payment, paid AI, WhatsApp send, backup/recovery, DNS, Hostinger or R2 operation occurred.

## Next
Complete genuine authenticated security checks and viewport acceptance when those contexts/tools are available; continue Milestone 4 account, loyalty and recommendation work in tested slices. Keep PR #58 open and production unchanged.
