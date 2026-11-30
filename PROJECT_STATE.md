# Zaqoota project state

## Active work · Milestone 3 staff operations

- Worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; latest application commit `e48dbfbf356a46ab32e864ba097802766437396e`. PR #58 remains draft and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Cloudflare Pages preview `https://codex-commercial-demo.zaqoota-app.pages.dev` deployed commit `e48dbfb`; deployment `d4ebda59-7ac2-4f10-a9e4-9a5051332ec7` succeeded. Preview uses isolated Supabase staging `xhmjsqpegnmexqasjuvr`; production branch is `production` and production deployments are disabled.
- Staging has applied migrations for central ordering, dish pricing/options, staff ordering/dispatch/assignments, preparation notes, staff attribution names and the batch-scope SQL correction. Migration files now use the same versions as staging history.
- Staff preparation notes are optional, limited to 240 characters, stored separately from customer batch summaries and returned through the staff-only batch summary. Confirmed synthetic manager submission: Table 1 Batch 7, Mint Lemonade Rs 320, note “QA-only: sauce on the side,” status submitted, attributed to Staging Manager.
- The first note migration had a PL/pgSQL ambiguity (`batch_id` local variable versus column). The corrected `v_saved_batch` function is applied on staging; the successful hosted submission and database readback verified the correction.
- Focused tests (2 across 2 files), TypeScript, Vite production build and build-safety passed before the SQL-only correction; the corrected RPC was exercised on staging. Existing large model-viewer chunk warning remains.
- Actual browser session was a manager session, not a waiter. It showed the submitted status and staff attribution. Responsive override did not resize the in-app viewport (measured about 742×744); requested phone/tablet/desktop views are unverified.
- Still open: waiter-only request/order flow, authenticated two-tenant authorization checks, browser notification delivery/escalation, and responsive layout inspection. Do not claim these passed. No production change, merge, payment, paid AI, WhatsApp send, backup or recovery operation occurred.

## Next

Obtain distinct authenticated waiter and M3-owner sessions once, then complete role/table boundaries, request lifecycle, staff order, two-tenant read/write, notification and responsive checks. Keep PR #58 unmerged.
