# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-11-29T18:24:00+05:00
- Reviewed source baseline: 3b120c486353bfcb45b9f062439841e8d7f29a82
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · Milestone 2 · 29 November 2026

- Worktree: `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; pushed head `3b120c486353bfcb45b9f062439841e8d7f29a82` (feature code `d602a8fd580e28b8f2b9570699bd97b8afafb5a0`). PR #58 remains draft.
- Protected Cloudflare branch preview [deployed successfully](https://codex-commercial-demo.zaqoota-app.pages.dev) for head `3b120c486353bfcb45b9f062439841e8d7f29a82`; Pages reported deployment `fe61c607-edf9-4fc1-9b9c-6a3cf18de9c8` as preview/success. Production branch remains unchanged.
- M2 staging migrations applied: `20261129112240_central_table_orders`, `20261129113535_retain_base_dish_price`, and `20261129124244_dish_options_and_structured_menu_import`.
- Hosted browser verified Table 1 batches 1–4. Batches 1–2 were pre-existing tests (Rs 6,273 and Rs 320); this pass submitted and staff-confirmed 1.5 L synthetic water with a Rs 30 ice extra (Rs 330), then Half Chicken Karahi (Rs 850). Customer showed four confirmed batches, Rs 7,773 running estimate and the option labels. POS remains final-bill authority.
- Staging target is Supabase project `xhmjsqpegnmexqasjuvr`; synthetic restaurant public code `fdf1f480`. No production, Hostinger, DNS, R2, backup, payment or paid AI action occurred.
- New local verification: TypeScript passed; 25 focused Vitest tests across 6 files passed; production Vite build and both build-safety checks passed (existing model-viewer/pdf chunk-size warnings). Staging RPC/metadata checks passed for column/function presence, owner-gated import, grants, validation and locked menu price reads.
- Hosted checks also verified a 15%-discounted Chicken Tikka size (Full Rs 663, Half Rs 425) through current-price revalidation; structured import preview/save of one English/Urdu dish with variants/modifier; explicit owner enable before public visibility; and category move-up/restore. Direct cross-tenant, replay and unauthorized confirmed-line tests using separate principals remain open. Central order status uses polling, not Realtime. No production, payment, backup or merge action occurred.

## Next

Finish focused security acceptance with distinct principals. Do not mark M2 complete until cross-tenant, replay and unauthorized update checks are verified.
