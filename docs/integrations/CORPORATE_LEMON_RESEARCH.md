# Corporate Lemon order integration — November15 research

**Conclusion:** the provided POS has order-taking UI, but no supported external-order contract was verified. Primary recommendation: obtain the vendor's documented tenant-scoped API/partner method and sandbox before connecting. Fallback: restaurant-approved manual handoff from a separate Zaqoota inbox, with staff explicitly confirming POS entry; neither is activated. No browser automation, request replay or live order test.

## Evidence and safety

The founder-provided authenticated [POS page](https://shahryars.corporatelemon.com/Sale/POS/47/1.html) was inspected passively through accessibility/DOM and a visual screenshot. No page control was clicked, no input changed, no request replayed and no session/credential extracted. Existing page scripts may make their own requests; we did not instrument or claim absence of background requests. No private business values, customer records, employee identities, running-order details or raw snapshots are saved in this report or prototype. Only sanitized feature-level observations below are retained.

Public research: domain-restricted API/pricing searches found no useful official specification. [Vendor root](https://corporatelemon.com/) returned a generic WordPress/template site, not an authenticated product/developer contract. Unrelated lemon.markets/Lemon Squeezy results are excluded. No guessed private endpoints were probed. Absence of documentation in this limited search is **not** proof that no private API exists. No vendor was contacted.

Zaqoota source inspected: `src/App.tsx`, `src/types/cart.ts`, `src/lib/cart.ts`, `src/components/CartDrawer.tsx`, current migration/function files. A read-only production catalog query checked table columns/policies without selecting restaurant records: menu_items has UUID/restaurant/category, price, availability/archive/model fields; dining_tables has UUID/restaurant/label; memberships use restaurant/user/role. No public.orders or public.order_items table was returned. Existing policies use is_member(restaurant_id) for items/tables; membership reads are own-user or is_admin. This is narrow catalog evidence, not a new exhaustive security audit.

## Workflow map: observed versus unknown

| Area | What evidence supports | What is not established |
|---|---|---|
| Order entry | Visually present item grid, cart columns Item/Price/Qty/Discount/Total, Place Order, Draft and Quick Invoice | What backend writes, inventory/accounting or kitchen side effects each action causes; no action tested |
| Order types | Dine In, Take Away, Delivery and Table controls visibly present | External channel identifiers, defaults, required fields and delivery requirements |
| Running orders | Running Orders control; page DOM includes modify/details/cancel and invoice/bill controls | Actual order state machine, receipt acknowledgment, unpaid create contract |
| Tables/seats | Table control visible; unactivated page DOM includes floor/table and seat guidance | Stable table/seat IDs, QR format, external table authorization; URL segments47/1 are NOT assumed restaurant/outlet IDs |
| Quantity/options | Qty column visible; unactivated DOM includes variations, modifiers, quantity and preparation note fields | Configured item-specific option rules/min-max combinations, external IDs and stock behavior |
| Kitchen | Unactivated DOM includes KOT and kitchen/bar/waiter panel elements | Whether placement automatically prints/routes to a station, deduplication and reprint behavior; panel-switch links not followed |
| Taxes/fees | Unactivated DOM includes tax, charge, tips, fixed/percentage discounts | Actual rates, tax-inclusive rules, rounding, exemptions, service and discount precedence |
| Payment | Unactivated DOM includes invoice/finalize, paid/due and payment-method fields; Place Order is visually separate from Quick Invoice | Whether API can create unpaid non-invoiced orders without financial posting; must be confirmed |
| Online/self orders | Unactivated page DOM includes Self/Online Orders, Set as Running Order, Decline, and settings navigation labels | Enabled/licensed features, external ingress authorization or documented partner API; not tested |
| Integration | No official API/webhook/import documentation verified | Auth/scopes, menu read, order create/status, signatures, sandbox, quota, support and pricing |

DOM presence includes hidden/unactivated templates. It proves UI vocabulary, not working/visible/configured capabilities. We deliberately skipped customer/financial screens, settings actions, panel switching and notifications that might acknowledge or mutate state.

## Options and costs

| Approach | Complexity/reliability | Permission/security/maintenance | Setup/monthly/per-order cost | First1–5 restaurants |
|---|---|---|---|---|
| Official API | Medium/high initially; best potential if documented idempotency/status available | Vendor/restaurant contract; server-only narrow tenant keys; versioned adapter | Vendor quote unknown for every fee; development/usage not quoted | Preferred if permitted and affordable |
| Official partner/import method | Medium, dependent on receipt/rejection/status support | Vendor-approved format/transport and operator process; no ad-hoc DB writes | Unknown; obtain written quote and license terms | Good alternative only after confirmation |
| Approved middleware | Medium; extra failure/support boundary | Verify actual supported Corporate Lemon connector, processors and data access | No compatible provider or prices verified; do not buy generic middleware | Avoid speculative subscription |
| Staff-confirmed manual handoff | Low integration complexity; staff entry/confirmation errors remain | Explicit restaurant approval; staff records POS reference and rejects mismatches; no automated POS access | No new service purchased; staff time/training + Zaqoota development/usage unpriced | Lowest-cost provisional fallback if staff accepts workload |
| Separate Zaqoota order inbox | Medium product/operations work; not automatic POS integration | Supabase tenant RLS, durable records, alerts/acknowledgment, retention and support ownership | Existing-host quota impact unknown; not guaranteed free; no vendor per-order quote | Build only when manual workflow approved |
| Live browser automation | Fragile, unsafe under concurrent restaurant configuration | Violates this task; unauthorized internal endpoints are not API contracts | Not evaluated/purchased | Rejected |

This local standard-library demonstration adds **$0 in hosting/subscriptions/service purchases**. It does not price production ordering: quote vendor fees, expected orders/day, payload/retention, Edge/DB/realtime usage, alert destination and staff capacity before committing. Existing paid/Free infrastructure costs are unchanged; no claim of indefinite free production capacity.

## Proposed architecture (not deployed)

Customer QR/menu/cart → server validation and authoritative quote → transactionally store request/outbox → authorized adapter → vendor receipt lookup/verified callback → trustworthy customer status. Preserve existing photo/AR/menu and owner/Admin controls.

1. Reuse existing menu/cart, currency and restaurant identity. Current cart stores local names/prices/quantities; reconciliation is convenient UI, not trusted checkout pricing. Current cart lacks operational submission, variant/modifier model, server quotes and durable order state. No existing production cart changed here.
2. Add separately reviewed orders/order_lines, integration_connections, versioned restaurant/location/item/variant/modifier/table mappings, outbox_attempts and append-only order_events. Foreign keys must include restaurant scope. Store immutable quote/accepted price snapshots, external order ID, scoped unique idempotency key and payload hash. Exact schema awaits official contract; no migrations prepared/applied here.
3. Server derives tenant from a validated menu/session context, not caller-chosen restaurant or arbitrary `t` query value. Table QR integrity needs an order-specific signed/bound grant; today's analytics visitor token/label alone is not automatically sufficient for ordering or anti-spam. Rate limits, quantity/value caps and restaurant ordering-enabled/entitlement checks required. Owner reads reuse is_member; ordinary diners only receive a narrow unguessable, session-bound order capability. No broad anonymous table access.
4. Vendor authoritative menu mapping/availability/quote is preferred. If Zaqoota owns prices, restaurant and vendor must agree explicit reconciliation rules. Reject mismatched menu versions, missing mappings, invalid modifiers, unavailable items, foreign tables and unsupported discounts. Use integer minor units and verified tax/rounding/fee rules; **do not copy synthetic10%/Rs50 rules**. An availability check is not an inventory reservation.
5. No unnecessary diner identity for dine-in; require only confirmed table/order fields. Ask vendor whether walk-in/unpaid allowed. Delivery/contact only later if genuinely necessary and approved. Notes bounded, escaped and excluded from routine logs. No card/payment processing; paymentStatus remains unpaid until an independently verified authorized system event.
6. Statuses: received_by_zaqoota → dispatch_pending → sent_to_vendor (receipt only) → accepted_by_restaurant / rejected. Timeout after possible submission → delivery_unknown, lookup by stable external key before any retry. If API cannot support idempotency/status lookup, stop automatic retries and require reconciliation. Do not show successful acceptance merely for HTTP200 or an inbox row.
7. Durable unique key per tenant/customer request, atomic outbox, row locks/leases and bounded retries survive worker/process restart. Browser locks alone do not prevent duplicate kitchen tickets. Verify signed callbacks with replay protection/event ordering; server credentials encrypted/protected outside browser bundles. No current production secret reused by this mock.
8. Restaurant-first operations: agree who sees new orders, accepts/rejects, prints KOT, handles offline POS, stale prices and overdue unacknowledged requests. Observability must distinguish pending/dropped/delivery-unknown from sales; existing analytics cannot become an order/billing source of truth. Retain reconciliation audit and define refunds/cancel scope later; no payment feature added.

## Prototype and verification

[Local lab](../../prototypes/corporate-lemon/README.md) uses a synthetic catalog, local session and mock adapter; no real vendor payload or network receiver.12 tests pass:20 concurrent identical submissions→1 receiver call, altered replay409, tenant/visitor denial, server pricing, version/table/options/stock validation, definite-failure same-ID retry, timeout receipt reconciliation, explicit acceptance/rejection, sanitized audit, Host/Origin/session/JSON/body guards.

Browser: desktop light view and390px dark view inspected; document scroll width390 at viewport390. Synthetic timeout→receipt check→explicit acceptance verified. Screenshots retained locally in ignored research artifacts; no live POS screenshots committed. First local browser connection timed out until the mock server was started with appropriate local access; no public tunnel or deployment used. Node retry Promise serialization bug caught/fixed; Host-spoof test switched from fetch (which normalized Host) to explicit Node HTTP request; final12/12 passed.

Limitations: in-memory/idempotency/audit lost on restart; demo sessions are not Supabase authentication; only one catalog and a second tenant denial fixture; no real order lifecycle, inventory, pricing or vendor interoperability proved. Real browser deny-after-reload/race/restart security needs a production design. No third-party endpoint exercised. No live integration success claimed.

Publication holds rechecked read-only before branch publication: Vercel Don't build anything, Cloudflare production automaticDisabled/previewsNone, no CF deploy hooks. No settings changed. Prototype outside src/public/supabase, not imported by build. No runtime, migration, Edge, workflow or hosting config changes. Required latest continuity records carried onto this branch from24d615c so release facts are not regressed to main's older preflight snapshot.

## Next gate

[Technical inquiry](CORPORATE_LEMON_VENDOR_INQUIRY.md) is prepared, not sent. Smallest next approval: authorize that sanitized inquiry to a **founder-verified vendor support/partner contact**. Share no restaurant/private records or credentials. Restaurant authorization for integration, official sandbox credentials through secure storage and a separately approved acceptance plan must precede any real submission. [Acceptance plan](CORPORATE_LEMON_ACCEPTANCE.md).

Review publication: [draft PR45](https://github.com/arsaluser-01/zaqoota-app/pull/45), not merged or deployed. Prototype [desktop screenshot](screenshots/corporate-lemon-mock-desktop.png), [mobile dark screenshot](screenshots/corporate-lemon-mock-mobile-dark.png). All screenshot data is synthetic. Initial implementation8704dfa; final branch head should be read from PR rather than inferred from this historical reference.
