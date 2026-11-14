# Future official integration acceptance — prepared, not executed

Prerequisites: written vendor contract/specification and sandbox, restaurant authorized operator and founder approval, least-privilege secure credentials, verified item/location/table mappings/tax rules, designated staff/kitchen/accounting observers and exact reversal/void procedure. Use official sandbox first. A live test needs a separate named window, synthetic items/order, inventory/payment/printing implications and authorized operator-led reversal; do not create one under research approval.

| Test | Required evidence |
|---|---|
| Happy path | One approved synthetic unpaid order, exact external receipt and separate acceptance reference; no invented successful status |
| Destination | Correct restaurant/outlet/table and staff/kitchen routing; no unrelated location notified |
| Items | Exact stable mapped products, quantities, variant and modifier combinations and bounded notes |
| Money | Vendor-agreed prices, tax inclusivity/rounding, fees and discounts; immutable approved quote; unpaid not falsely verified |
| Stock/menu drift | Unavailable/missing/changed-priced item rejected or explicitly requoted before confirmation |
| Duplicate/races | Same key repeated/concurrent yields one POS order and one KOT; changed payload rejected; dispatcher restart does not duplicate |
| Lost response | Timeout before/after receipt; external-reference lookup prevents blind resend; no irreconcilable double ticket |
| Lifecycle | Vendor acknowledgement, acceptance, rejection and delayed/unknown status accurately reflected; out-of-order/replayed callback denied |
| Isolation | Foreign tenant/item/table/order and unauthorized diner/owner/operator requests denied; secrets absent from client/logs |
| Operations | Staff can reconcile stale/failed requests; no silent abandonment; notification failure visible; actual incident owner named |
| Side effects | Verify agreed stock, KOT, accounting/payment/receipt effects; no unexpected payment, refund or register action |
| Abort | Stop on duplicate, wrong table/tenant, price mismatch, leakage or unplanned side effect; operator handles agreed reversal, never ad-hoc delete/DB edits |

Record actual request/receipt hashes and sanitized outcomes without credentials, customer data or private accounting logs. Separately approve retention and monitoring before customer rollout. Current12 local mock tests and synthetic browser verification do not satisfy this real acceptance plan.
