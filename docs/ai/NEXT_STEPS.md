# Next steps — Zaqoota Milestone 2

## Active

1. Add owner-configurable dish sizes/variants and priced modifiers to the existing menu editor, cart and server-validated order snapshots.
2. Improve category organization/order controls using existing `categories.sort_order`.
3. Complete the guided structured menu import with owner review.
4. Add focused tests for option price validation, stale options and locked order-line snapshots.

## Verified checkpoint

- Central Table 1 ordering flow is verified on the protected staging preview: two separate batches were submitted and confirmed; the customer running order showed both confirmed batches.
- Staging migrations: `20261129112240_central_table_orders`, `20261129113535_retain_base_dish_price`; evidence: [hosted order verification](evidence/2026-11-29-m2-orders.json).
- Branch `codex/commercial-demo`, source checkpoint `d25b1a86083b751d5685608559014c882c76241f`; keep PR #58 draft and unmerged.

## Parked / Later

- Physical phone acceptance, separate waiter-session authorization, true Realtime delivery, POS payment/bill integration and order-linked loyalty earning remain unverified or out of scope for the vertical slice.
- Existing `dist-build-check/` and `mock-menu-upload.png` are preserved untracked artifacts; do not remove or stage them.
