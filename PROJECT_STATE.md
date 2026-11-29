# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-11-29T16:39:37+05:00
- Reviewed source baseline: d25b1a86083b751d5685608559014c882c76241f
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · Milestones 1 and 2 · 29 November 2026

- Worktree: `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; verified implementation checkpoint `d25b1a86083b751d5685608559014c882c76241f`.
- M1 fixes and the M2 central table-order vertical slice are committed and pushed. Preview: [Cloudflare Pages](https://codex-commercial-demo.zaqoota-app.pages.dev), deployment `53772ac9-f71d-42ed-b537-03a843b37139`.
- M1: focused responsive menu/offer/cart/staff navigation refinements and per-request-type busy state. Code checks pass. Physical phone acceptance and several broad selector/brand edge cases remain unverified; see `docs/ai/REQUIREMENTS_TRACKER.md`.
- M2 staging migrations applied: `20261129112240_central_table_orders` and `20261129113535_retain_base_dish_price`; complete staging history is recorded in `docs/ai/evidence/2026-11-29-m2-orders.json`.
- Hosted browser verified synthetic Table 1 batch 1 submit → staff confirm → batch 2 submit → staff confirm. Customer saw both confirmed batches and Rs 6,593 running estimate. POS remains authoritative for final billing.
- Staging target is Supabase project `xhmjsqpegnmexqasjuvr`; synthetic restaurant public code `fdf1f480`. No production, Hostinger, DNS, R2, backup, payment or paid AI action occurred.
- Focused tests: 24 passed; TypeScript and production build/build-safety checks passed before the final SQL-only correction. The correction was applied and the browser workflow passed; tests were not rerun because no frontend/source code changed after that check.
- The queue/customer status use polling (15s staff / 10s customer), not Realtime. Physical phone, independent waiter-session, cross-tenant attack testing, variants/modifiers, structured import, and POS billing integration remain open.

## Next

Continue M2 with reusable priced sizes/variants/modifiers using the current menu, cart and server pricing flow; then improve owner category organization and guided structured import. Preserve the completed staging evidence and do not mark the whole M2 complete until remaining requirements are implemented and verified.
