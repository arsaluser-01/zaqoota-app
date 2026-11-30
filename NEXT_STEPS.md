# Next steps — Zaqoota Milestone 3

## Active
1. In one waiter-only session, verify assigned versus unassigned tables, service request accept/complete/escalation, staff-assisted order, attribution and customer visibility.
2. Use a distinct M3 owner session for authenticated cross-tenant reads and writes across menu, orders, sessions and assignments.
3. Test actual browser notification delivery where supported and inspect waiter/manager/order composer at 390×844, 768×1024 and 1440×900. Physical phone acceptance remains a user test.
4. Continue the approved staff operations scope only after the above gates; keep PR #58 draft and unmerged.

## Verified checkpoint · 30 November 2026
- Application commit `e48dbfbf356a46ab32e864ba097802766437396e`; its source checkpoint is `6820f421dbf11d3714d9ea53ec06121b48c6962f`. Draft PR #58 is open and unmerged.
- Cloudflare Pages preview deployment `d4ebda59-7ac2-4f10-a9e4-9a5051332ec7` succeeded for `codex/commercial-demo`; URL https://codex-commercial-demo.zaqoota-app.pages.dev. It uses isolated Supabase staging `xhmjsqpegnmexqasjuvr`.
- Applied staging migrations `20261130100553_staff_order_preparation_notes`, `20261130101111_staff_order_attribution_name`, and `20261130101605_fix_staff_order_note_batch_scope`. Repository filenames match staging history.
- Hosted manager submitted Table 1 Batch 7: Mint Lemonade, quantity 1, Rs 320, preparation note “QA-only: sauce on the side.” Status was submitted/awaiting confirmation; staging readback confirmed the price, note and `submitted_by`. Staff UI showed “Entered by Staging Manager” and the note.
- The first RPC attempt exposed SQLSTATE 42702 from a `batch_id` variable/column collision and rolled back. The follow-up `v_saved_batch` migration was applied; the successful repeat and staging readback verify this fix. This was a manager-authored test, not waiter verification.
- Focused tests (2 across 2 files), TypeScript, Vite build and bundle-safety passed on application commit 6820f42 before the SQL-only correction; the live corrected RPC was exercised. Build retains the existing large model-viewer chunk warning.
- The in-app browser viewport override had no effect; only its approximately 742×744 manager view was measured. No exact responsive sizes, waiter-only screen, notification delivery, physical phone or locked-screen behavior is claimed.

## Parked / Later
- Distinct waiter and M3-owner authenticated sessions are still required for role/table boundaries, request lifecycle and two-principal tenant isolation.
- Browser notification delivery, responsive viewport checks, WebSocket Realtime delivery, physical-phone behavior, POS final billing and completed-order loyalty remain unverified or deferred.
- Preserve untracked `dist-build-check/` and `mock-menu-upload.png`; do not merge PR #58 or change production.
