# Next steps — Zaqoota Milestone 2 hosted acceptance

## Active

1. Obtain two authorized synthetic tenant principals and separate owner, manager and waiter accounts; run cross-tenant and role-matrix checks on staging.
2. Exercise concurrent duplicate submissions over separate database connections; sequential replay and mismatched-key rejection passed in a transaction that rolled back.
3. Keep PR #58 draft; do not mark Milestone 2 complete or start Milestone 3 until the remaining required security checks pass.

## Verified checkpoint

- Central Table 1 ordering flow is verified on the protected staging preview: two earlier and two new batches were confirmed; the latest two used a sized water + priced extra (Rs 330) and Half Chicken Karahi (Rs 850). Customer total Rs 7,773.
- Current source is live in Pages preview for `3b120c486353bfcb45b9f062439841e8d7f29a82`. Hosted verification also covered discounted variant price (Rs 425), structured import preview/save/owner enable, customer option display and reversible category ordering.
- Additional staging security evidence: public order-line reads and authenticated direct line updates/deletes are denied; an attempted confirmed-line update hit immutable-history SQLSTATE 23514; sequential same-key replay returned the original batch; mismatched payload reuse hit 23505; random customer status token returned null. The replay test's session and order were rolled back.
- Staging migrations: `20261129112240_central_table_orders`, `20261129113535_retain_base_dish_price`, `20261129124244_dish_options_and_structured_menu_import`; evidence: [hosted central order verification](evidence/2026-11-29-m2-orders.json) and [option/import migration verification](evidence/2026-11-29-m2-options.json).
- Branch `codex/commercial-demo`, head `3b120c486353bfcb45b9f062439841e8d7f29a82`; keep PR #58 draft and unmerged.

## Parked / Later

- Direct tenant isolation across two distinct authorized tenants, positive/negative owner-manager-waiter role checks, concurrent duplicate submissions, physical phone acceptance, and separate waiter-session authorization remain unverified. Realtime is not configured; status updates use polling. POS billing and order-linked loyalty earning remain out of scope for this vertical slice.
- Existing `dist-build-check/` and `mock-menu-upload.png` are preserved untracked artifacts; do not remove or stage them.
