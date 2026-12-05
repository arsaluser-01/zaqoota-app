# FoodLantern remediation ledger

Baseline: protected Cloudflare staging `9b3b2bbbec8d3994599d93d56759760840290f76`, release branch `codex/commercial-demo`, isolated staging Supabase. Production is not authorized. This ledger extends the existing [27-point tracker](REQUIREMENTS_TRACKER.md); prior findings/acceptance remain unless replaced by scoped evidence.

| ID | Candidate implementation | Evidence and next acceptance |
|---|---|---|
| D01 | Validate exact two-decimal options by canonical minor-unit round trip and existing range. Typed fixed/percentage discounts and add-ons use cents and basis points, rounding nonnegative half-cents up to match PostgreSQL. Legacy multiplier compatibility preserved. | TypeScript regressions for 0.29/1.13 and invalid precision; compare normal customer/staff entry points on staged synthetic options. No snapshot or SQL changes. |
| D02 | Skip disabled option groups consistently with customer pricing and existing SQL; reject stale selected options. | Staff/customer regression. Verify on a safe draft fixture, not by modifying a live order. |
| D03 | Match complete routes, accept one trailing slash consistently, preserve valid table aliases and recover unknown paths via scanner. | Route matrix regression; smoke invalid paths and valid QR links with a current browser. |
| D04 | Move authenticated owner login/signup navigation to a post-render replace. | Code review; need signed-in owner browser smoke and back behavior. Staff/customer/auth recovery paths intentionally unchanged. |
| D05 | Shared neutral dish illustration for unconfigured or failed images; retry new URLs. | Staging metadata: 0 of 11 visible synthetic dishes have configured photos. Genuine approved dish assets are still needed; no stock substitutes passed off as food photos. |
| D06 | Only verified discounts and bundles in Offers; localized labels and empty/error state. Separate owner-written announcements from verified prices. | Component regressions; verify real Offers and narrow Urdu layout; owner-written announcement text is not represented as a price. |

## Assisted-order follow-up

- Owner-side staged draft produced two rows during the reverse-extras trial. Both rows contained both extras at the same price, confirmed by visible labels; the runtime cause remains open.
- Staff UI independently retained a blocking disabled-required guard over the corrected shared pricing rule. Follow-up removes the guard and resets form selections after adding. Verify both in the exact staged browser build before closure.

## Continued remediation program

See [the 12-workstream ledger](REMEDIATION_PROGRAM.md). Staff table preference could discard or retarget draft state, and quantity above 20 could be silently truncated; the follow-up stages explicit protection. The prior "reverse extras" and disabled required group drafts passed as owner. Independent manager/guest live acceptance remains separate.

## Release checkpoints

1. Verify exact head, candidate application and continuity CI; promote only the staging branch with a non-forced expected-SHA update. Confirm the Cloudflare alias and exact deployed SHA before testing.
2. Stage a clean nonfinancial scenario for customer → staff and table turnover without touching existing orders. Test full role boundaries only through approved ordinary workflows. Use physical Android and iPhone to check AR, notifications, keyboard/touch/Urdu, and QR-to-menu timing.
3. Compare expected migration definitions, grants and behavior in a disposable database. Staging already contains the core objects for the three unmatched names; do not repair/replay on staging based on migration labels. No DB migration in the candidate.
4. Verify current backup freshness, failure alert delivery, and a timed restore in isolation before a pilot. Preserve existing scheduling and access policies.
5. Commercial grace, downgrade, grandfathering, real pricing and payment policy require founder decisions. Test operator/MFA and qualifying loyalty only with authorized separate fixtures. Do not equate replay/unit tests with full launch certification.

The audit baseline scores and controlled-pilot hold remain in force until evidence warrants reassessment. New functional and architecture work must satisfy the listed acceptance conditions, not silently expand product scope.

## D07 · Oversized guest table selections

The dine-in cart could exceed the database's limit of 20 units per selection, 20 distinct selections, or 50 units total. Guests could attempt to send, then get a generic failure and an unhelpful suggestion to refresh prices. Show the actual limit and how to correct it beside the dine-in submit control. Preserve the draft and allow edits; do not silently truncate. The guest submission helper also rejects the oversized payload before retrieving a session or performing a submit call. WhatsApp and staff flows are unchanged. The database remains authoritative.

Verification: cover each boundary, invalid quantities, and an oversized guest request that makes no submit call, followed by a corrected request that sends once. A staging browser pass and an actual-device pass are recorded separately.
