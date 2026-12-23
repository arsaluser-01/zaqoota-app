# Owner Analytics prototype parity correction

Baseline #287 protected staging `1a84c1ad7625fbf6f9c33ab00ebaf436dc58c2a3`. Founder reported missing prototype charts and wrong visit-first history. Compare all 17 report definitions against the approved prototype; preserve the existing owner navigation and actual data, not sample values.

| Report | Restored / retained | Remaining semantic or data gap |
|---|---|---|
| Overview | Order value line + prior series, status donut, 24-hour heat tiles, popular dishes, top five tables by visits | Menu opens remain in engagement; recorded order value ≠ settled money |
| Order value and bills | Daily order value line; recorded bill cohort split donut; tax, request and attestation trends | No official POS settlement or receipt ledger |
| Order & visit explorer | Order count line, current status donut; paginated order number/table/status filters, expandable recorded lines and page CSV | Existing order numbers are visit-local; table/date/reference distinguish repeats |
| Cancellations | Cancelled value, reason donut and daily cancellation trend | No refunds inference |
| Offers | Offer batches, uptake line, popularity rank, recorded value/savings | Savings only known recorded served line prices |
| Dishes/categories | Ranked ordered units, recorded category value donut, views | Historical category assignment not recorded; current category attribution |
| Variants | Serving size donut and separate modifiers rank | Stored legacy component coverage only |
| Menu engagement | Daily line and dish ranking, view trend | Unique visitors and conversion not measured |
| 3D | AR start/error lines and dish ranking | Inline view telemetry still missing |
| Kitchen | Actual median confirmation/serve and 90th percentile; daily median line and dish timing rank with recorded batch timestamps | Dish timing is batch-level proxy, not dish prep timing |
| Tables | Compact numerical popularity, no visit-history duplicate | Physical occupancy unknown |
| Guest requests | Type donut, recorded median response by type, daily count line | Unanswered excluded from response; no full staff-phone proof |
| Team | Actual recorded actor counts and status/request trends | Per-member ranking needs separately reviewed actor identity mapping; no invented staff identities |
| Feedback | Recorded rating distribution, dimension scores with samples, daily trends | Private comments not duplicated in report |
| Loyalty | Award line, event mix donut, reward dish ranking | No identity/member listing exposed |
| Promotions | Existing truthful configuration counts | Actual impressions/clicks/attributable orders not recorded; telemetry separate |
| Audit | Activity line, action donut, searchable latest events | Not full platform audit |

Backend additive read-only RPC for history with exact tenant/role authorization, bounded filters and page size 25; existing analytics RPC returns additive fields and preserves previous keys for current frontend. Stored order lines only; no guest data, changes to orders, fake revenue, package/tenant settings or production. Charts: responsive line/dashed comparable period where available, interactive donut legend and exact values, hourly heat tiles, rank bars and export. Table visits shown as compact counts in Overview and Operations; no raw visit list. PGlite fixture and mounted component test pass; exact CI and protected staging deployment/visual confirmation pending. 
