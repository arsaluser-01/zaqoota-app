# Next steps — Zaqoota Milestone 2 hosted acceptance

## Active

1. Push the verified source checkpoint and redeploy the protected Cloudflare preview against the same isolated staging project.
2. In the hosted browser, create synthetic water sizes and half/full dish portions, then submit and confirm an optioned order and verify locked customer/staff totals.
3. Verify owner category ordering, featured-dish reuse and structured template download → review → approved save.
4. Complete focused tenant/role, replay, unauthorized update and immutable confirmed-line checks; do not claim complete M2 until these hosted checks pass.

## Verified checkpoint

- Central Table 1 ordering flow is verified on the protected staging preview: two separate batches were submitted and confirmed; the customer running order showed both confirmed batches.
- Staging migrations: `20261129112240_central_table_orders`, `20261129113535_retain_base_dish_price`, `20261129124244_dish_options_and_structured_menu_import`; evidence: [hosted central order verification](evidence/2026-11-29-m2-orders.json) and [option/import migration verification](evidence/2026-11-29-m2-options.json).
- Branch `codex/commercial-demo`, feature checkpoint `d602a8fd580e28b8f2b9570699bd97b8afafb5a0`; keep PR #58 draft and unmerged.

## Parked / Later

- Physical phone acceptance, separate waiter-session authorization, true Realtime delivery, POS payment/bill integration and order-linked loyalty earning remain unverified or out of scope for the vertical slice.
- Existing `dist-build-check/` and `mock-menu-upload.png` are preserved untracked artifacts; do not remove or stage them.
