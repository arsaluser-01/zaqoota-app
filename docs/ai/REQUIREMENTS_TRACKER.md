# Zaqoota product refinement tracker

Status is based on repository evidence as of 29 November 2026. Hosted browser evidence is recorded separately in `PROJECT_STATE.md`; a code-complete status does not imply physical-phone acceptance.

| # | Requirement | Status | Evidence / remaining work |
|---:|---|---|---|
| 1 | Offers and deals should be clearer and more useful | M1 accepted in code | `MenuOffers.tsx` and owner offer screens show savings and bundle contents; continue visual refinement only from user feedback. |
| 2 | Clear customer checkout, ordering status and dine-in/takeaway choices | Partly complete | Hosted Table 1 dine-in batches now submit and show status; WhatsApp remains a separate review-and-handoff flow. Pickup/delivery lifecycle remains later. |
| 3 | Call waiter, bill, water and assistance requests | M1 accepted in code | Customer request receipts and statuses exist; actions now submit concurrently by request type, with same-type protection. |
| 4 | Size options for water and priced add-ons, added to an order and bill | Implemented in code; hosted acceptance pending | Existing menu editor/cart/server order path support size overrides, modifiers, pricing validation and locked line components. Actual variant order and confirmed snapshot still need hosted browser verification. |
| 5 | Reusable dish sizes, variants and priced modifiers | Implemented in code; hosted acceptance pending | One required size group plus required/optional modifier groups use the existing menu/cart/offer pricing engine; old dishes and fixed/percentage offers remain supported. |
| 6 | Complete-your-meal recommendations and useful analytics | Partly complete | Bundle upgrade action is functional and prevents partial replacements; recommendation attribution/analytics remain. |
| 7 | WhatsApp customer name, address and contact details where needed | Deferred | Current WhatsApp checkout supports order type and optional instructions; it does not collect structured customer details. |
| 8 | Compact, theme-consistent language selection | M1 accepted in code | Compact menu language control is in the customer header. |
| 9 | Distinguish local selection, customer service and submitted orders | M2 vertical slice verified on staging | Hosted customer batch 1 (Rs 6,273) was submitted, staff-confirmed, followed by batch 2 (Rs 320), also confirmed. Customer saw both batches and Rs 6,593 running estimate; POS remains final. Polling fallback, not Realtime. |
| 10 | Loyalty linked to completed orders | Partly complete | Loyalty feature exists, but automated earning from completed central orders is not connected yet. |
| 11 | Active table count | Implemented | Service settings and active table roster already provide table state. |
| 12 | Manager assignment and waiter capacity/workload visibility | Partly complete | Manager/table assignment exists; capacity balancing and workload fairness remain. |
| 13 | Activate tables and generate table QR links | Implemented | Active tables are validated server-side and existing QR routes use the table key. |
| 14 | Show staff names rather than email addresses | Deferred | Existing staff roster still needs a safe display-name/onboarding design. |
| 15 | Escalate unaccepted requests and balance waiter workload | Deferred | No escalation timers or fairness algorithm. |
| 16 | Audible alerts, including screen-off behavior | Partly complete | Staff can enable an in-page sound after interaction; reliable background/screen-off alerts need a later notification design. |
| 17 | Private feedback and a consistent optional Google review invitation | Implemented | Anonymous feedback and owner review status exist; Google invitations are not rating-selective. |
| 18 | Loyalty card, stamps, receipt tracking, cost, earning and reset rules | Partly complete | Program and stamp flows exist; full operational accounting/reset requirements still need review. |
| 19 | Owner menu organization, favorites and top dishes | Partly complete | Owner can reorder existing categories; customer ordering follows `categories.sort_order`. Existing recommendation featured-fallback rules can surface chosen dishes; persistent favorites remain out of scope. |
| 20 | Customer favorites and category ordering | Partly complete | Demo favorites and category navigation exist; persistent customer accounts/favorites are not in scope yet. |
| 21 | Owner navigation arrows | M1 accepted in code | Scroll controls now expose labels, control relationships, visible keyboard focus and 44px targets. |
| 22 | Improve menu hierarchy, density and offer visibility | M1 accepted in code | Offers are distinct from category navigation; desktop and narrow viewports still need real-device acceptance. |
| 23 | Theme-consistent native dropdowns/selectors | Partly complete | WhatsApp order type uses themed radio cards; staff restaurant selector is light/dark themed. Other owner/admin selectors need route-by-route visual acceptance. |
| 24 | Recommendation eligibility and priority informed by analytics | Partly complete | Existing rule-based recommendations are reused; analytics-based ranking is not connected. |
| 25 | Mock AI import and structured menu template with owner review | Implemented in code; hosted acceptance pending | Existing mock extraction remains. JSON template supports category/dish English and Urdu, variants and modifiers; client review plus owner-only idempotent atomic save reuses the existing import transaction. |
| 26 | Practical owner analytics | Partly complete | Existing dashboard analytics remain; central table-order metrics are not yet added. |
| 27 | Separate production and demo configuration | Partly complete | Current commercial-demo preview targets staging; production branch behavior remains unchanged. Recheck preview configuration before any release. |

## Milestone 2 vertical slice

`20261129112240_central_table_orders.sql` and corrective `20261129113535_retain_base_dish_price.sql` are applied to the isolated Supabase staging project. They add token-scoped sessions, idempotent batches, server-side current-price resolution, immutable line snapshots, staff queue/transition RPCs and polling. On 29 November 2026, hosted browser verification completed Table 1 batch 1 submit → staff confirm → batch 2 submit → staff confirm; the customer view showed both confirmed batches and the Rs 6,593 combined estimate. This verifies the central ordering vertical slice, not all of Milestone 2. No physical phone test, separate waiter login, Realtime delivery, final POS billing, or cross-tenant attack test was performed in this pass.

`20261129124244_dish_options_and_structured_menu_import.sql` is also applied to staging. It adds validated menu options, Urdu option fields in the public menu, fixed/percentage discount metadata for accurate variant prices, and an owner-only structured import path using the existing idempotent import transaction. Read-only staging checks confirmed the new column, RPC source/security properties, grants and price-row locking. Local TypeScript, 25 focused tests and a production build passed.

Remaining M2 acceptance: use the hosted owner/customer/staff interfaces to create/select half/full and bottle-size dishes, confirm stored option prices and additional batches, verify category order and structured import save, and perform cross-tenant/role/locked-line attack checks. The deployed preview has not yet been rebuilt with this source checkpoint. POS final billing remains authoritative; the work does not implement POS billing. This does not declare all of M2 complete.
