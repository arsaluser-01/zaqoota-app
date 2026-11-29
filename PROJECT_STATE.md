# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-11-29T18:03:00+05:00
- Reviewed source baseline: d602a8fd580e28b8f2b9570699bd97b8afafb5a0
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · Milestone 2 · 29 November 2026

- Worktree: `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; feature checkpoint `d602a8fd580e28b8f2b9570699bd97b8afafb5a0`. New implementation is locally verified; push/deployment pending.
- M1 fixes and central table-order vertical slice remain preserved. Existing protected preview: [Cloudflare Pages](https://codex-commercial-demo.zaqoota-app.pages.dev); last known code deployment `53772ac9-f71d-42ed-b537-03a843b37139`.
- M2 staging migrations applied: `20261129112240_central_table_orders`, `20261129113535_retain_base_dish_price`, and `20261129124244_dish_options_and_structured_menu_import`.
- Hosted browser verified synthetic Table 1 batch 1 submit → staff confirm → batch 2 submit → staff confirm. Customer saw both confirmed batches and Rs 6,593 running estimate. POS remains authoritative for final billing.
- Staging target is Supabase project `xhmjsqpegnmexqasjuvr`; synthetic restaurant public code `fdf1f480`. No production, Hostinger, DNS, R2, backup, payment or paid AI action occurred.
- New local verification: TypeScript passed; 25 focused Vitest tests across 6 files passed; production Vite build and both build-safety checks passed (existing model-viewer/pdf chunk-size warnings). Staging RPC/metadata checks passed for column/function presence, owner-gated import, grants, validation and locked menu price reads.
- Hosted owner session confirms the current preview is still serving its earlier build (the menu view lacks the new option editor), so optioned-order acceptance and import-save checks cannot yet be made on the new code. The central queue/customer order status uses polling, not Realtime. POS remains final-bill authority. No production, payment, backup or merge action occurred.

## Next

Push/redeploy this checkpoint, then verify the new owner/customer workflows and security boundaries against staging. Do not mark M2 complete until an optioned order has been submitted, confirmed and observed as a locked price snapshot.
