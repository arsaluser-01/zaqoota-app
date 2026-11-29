# Zaqoota product refinement tracker

Status is based on repository evidence as of 29 November 2026. Hosted browser evidence is recorded separately in `PROJECT_STATE.md`; a code-complete status does not imply physical-phone acceptance.

| # | Requirement | Status | Evidence / remaining work |
|---:|---|---|---|
| 1 | Offers and deals should be clearer and more useful | M1 accepted in code | `MenuOffers.tsx` and owner offer screens show savings and bundle contents; continue visual refinement only from user feedback. |
| 2 | Clear customer checkout, ordering status and dine-in/takeaway choices | Partly complete | Hosted Table 1 dine-in batches now submit and show status; WhatsApp remains a separate review-and-handoff flow. Pickup/delivery lifecycle remains later. |
| 3 | Call waiter, bill, water and assistance requests | M1 accepted in code | Customer request receipts and statuses exist; actions now submit concurrently by request type, with same-type protection. |
| 4 | Size options for water and priced add-ons, added to an order and bill | Hosted order acceptance verified | Synthetic 1.5 L water plus ice reached staff at Rs 330, was confirmed and appeared in the customer running order with the option names and locked amount. |
| 5 | Reusable dish sizes, variants and priced modifiers | Hosted acceptance and scoped security checks verified; full tenant/role matrix pending | Synthetic Half Karahi was submitted/confirmed at Rs 850; water options at Rs 330; Chicken Tikka half price showed Rs 425 after its 15% offer and current-price revalidation. Direct table grants are denied and immutable confirmed lines reject edits; distinct tenant/role checks remain open. |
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
| 25 | Mock AI import and structured menu template with owner review | Structured import hosted acceptance verified; AI extraction remains mock | One synthetic English/Urdu dish with two sizes and an extra was previewed, approved and saved; owner then enabled it and the customer selector showed all three choices. Mock AI panel identifies its provider and returns samples. |
| 26 | Practical owner analytics | Partly complete | Existing dashboard analytics remain; central table-order metrics are not yet added. |
| 27 | Separate production and demo configuration | Partly complete | Current commercial-demo preview targets staging; production branch behavior remains unchanged. Recheck preview configuration before any release. |

## Milestone 2 vertical slice

`20261129112240_central_table_orders.sql` and corrective `20261129113535_retain_base_dish_price.sql` are applied to isolated Supabase staging. Hosted browser verification completed Table 1 batch 1 → staff confirm → batch 2 → staff confirm; this pass added two optioned batches: 1.5 L Mineral Water + ice (Rs 330) and Half Chicken Karahi (Rs 850). Staff saw the server-calculated line snapshots, confirmed both, and the customer saw all four confirmed batches totaling Rs 7,773. POS remains final-bill authority; status updates use polling.

`20261129124244_dish_options_and_structured_menu_import.sql` is also applied to staging. Owner UI saved required bottle/portion sizes, optional priced extras and a structured English/Urdu sample with variants. The import appeared in review, saved unavailable, then became visible only after the owner enabled it. Category move-up and restore actions succeeded. The customer picker showed bottle sizes/extras and half/full portions; current-price check showed Chicken Tikka Full Rs 663 and Half Rs 425 after its 15% offer. Local TypeScript, 25 focused tests across 6 files, production build and both build-safety checks passed. Read-only staging checks confirmed option validation, locked menu price reads, owner import gate, grants and preserved owner RLS.

Additional staging security verification: anon SELECT and authenticated UPDATE/DELETE on private order lines are denied; an attempted update to an existing confirmed synthetic line was rejected by the immutable trigger (SQLSTATE 23514); same-key/same-payload replay returned the original batch; same-key/different-payload reuse was rejected (SQLSTATE 23505); random customer status token returned null. The replay test session and batch were rolled back.

Remaining M2 acceptance: direct cross-tenant checks between two distinct authorized principals, positive/negative owner/manager/waiter authorization, and concurrent duplicate submissions over separate database connections. Physical-phone checks, a separate waiter session, WebSocket Realtime and final POS billing remain unverified or outside the vertical slice. The branch preview uses isolated staging; Milestone 2 is not complete.
