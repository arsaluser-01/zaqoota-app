# Next steps — Zaqoota Milestone 2 hosted acceptance

## Active

1. Complete focused cross-tenant and owner/manager/waiter authorization checks with distinct principals.
2. Verify replay/double-submit and unauthorized confirmed-line edits/corrections; use staging only.
3. Keep PR #58 draft; do not mark Milestone 2 complete until the security checks pass.

## Verified checkpoint

- Central Table 1 ordering flow is verified on the protected staging preview: two earlier and two new batches were confirmed; the latest two used a sized water + priced extra (Rs 330) and Half Chicken Karahi (Rs 850). Customer total Rs 7,773.
- Current source is live in Pages preview for `3b120c486353bfcb45b9f062439841e8d7f29a82`. Hosted verification also covered discounted variant price (Rs 425), structured import preview/save/owner enable, customer option display and reversible category ordering.
- Staging migrations: `20261129112240_central_table_orders`, `20261129113535_retain_base_dish_price`, `20261129124244_dish_options_and_structured_menu_import`; evidence: [hosted central order verification](evidence/2026-11-29-m2-orders.json) and [option/import migration verification](evidence/2026-11-29-m2-options.json).
- Branch `codex/commercial-demo`, head `3b120c486353bfcb45b9f062439841e8d7f29a82`; keep PR #58 draft and unmerged.

## Parked / Later

- Physical phone acceptance, separate waiter-session authorization, true Realtime delivery, POS payment/bill integration and order-linked loyalty earning remain unverified or out of scope for the vertical slice.
- Existing `dist-build-check/` and `mock-menu-upload.png` are preserved untracked artifacts; do not remove or stage them.
