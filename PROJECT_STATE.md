# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-11-29T17:47:49+05:00
- Reviewed source baseline: 147e678bfc5bdf93fb73e69bf89e2c808dbc86d2
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · Milestone 2 · 29 November 2026

- Worktree: `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; parent checkpoint `147e678bfc5bdf93fb73e69bf89e2c808dbc86d2`. New implementation is locally verified; push/deployment pending.
- M1 fixes and central table-order vertical slice remain preserved. Existing protected preview: [Cloudflare Pages](https://codex-commercial-demo.zaqoota-app.pages.dev); last known code deployment `53772ac9-f71d-42ed-b537-03a843b37139`.
- M2 staging migrations applied: `20261129112240_central_table_orders`, `20261129113535_retain_base_dish_price`, and `20261129124244_dish_options_and_structured_menu_import`.
- Hosted browser verified synthetic Table 1 batch 1 submit → staff confirm → batch 2 submit → staff confirm. Customer saw both confirmed batches and Rs 6,593 running estimate. POS remains authoritative for final billing.
- Staging target is Supabase project `xhmjsqpegnmexqasjuvr`; synthetic restaurant public code `fdf1f480`. No production, Hostinger, DNS, R2, backup, payment or paid AI action occurred.
- New local verification: TypeScript passed; 25 focused Vitest tests across 6 files passed; production Vite build and both build-safety checks passed (existing model-viewer/pdf chunk-size warnings). Staging RPC/metadata checks passed for column/function presence, owner-gated import, grants, validation and locked menu price reads.
- Variant ordering, structured import save, category ordering and tenant/role attack checks have not yet been verified through the deployed browser. The central queue/customer order status uses polling, not Realtime. POS remains final-bill authority. No production, payment, backup or merge action occurred.

## Next

Push/redeploy this checkpoint, then verify the new owner/customer workflows and security boundaries against staging. Do not mark M2 complete until an optioned order has been submitted, confirmed and observed as a locked price snapshot.
