## 1 January 2027 · Production trial passed

Next action: start gate 4 of the [launch plan](LAUNCH_PLAN.md) with the founder: list the current DNS records for `daavaro.com`, then prepare Hostinger. Each setting needs its own approval. Applying the updates waits for gate 5.

## 1 January 2027 · Release command ready

Next action: with founder approval, the founder runs the trial of the [release command](PRODUCTION_UPDATE.md) on production at a quiet time. The release itself waits for gate 4 and its own approval.

## 1 January 2027 · Updates practised, no backup

Next action: with founder approval, prepare and locally test one release command that applies the 66 updates with exact line endings, records each one and stops at the first failure ([plan](LAUNCH_PLAN.md), gate 3). Running it on production is a separate approval.

## 1 January 2027 · Production backup prepared

Next action: with founder approval, the founder runs the [production backup](PRODUCTION_BACKUP.md) in a quiet moment and stores the key and a second copy safely. Then plan the trial restore and the rehearsal of the 66 updates ([plan](LAUNCH_PLAN.md), gate 3).

## 1 January 2027 · Staging paused

Next action: with founder approval, take a fresh production backup, then restore it into a temporary free project and rehearse the 66 updates ([plan](LAUNCH_PLAN.md), gate 3).

## 1 January 2027 · Security, privacy, fonts, photos and wording

Next action: founder approves the privacy text and gives its contact address; then review and merge `fix/faster-clearer-menus`, which contains both branches. After that, decide on pausing staging and continue the [launch plan](LAUNCH_PLAN.md) at gate 3. Browser tests on every pull request wait until after launch.

## 1 January 2027 · Code cleanup, steps 1 and 2

Next action: founder reviews and merges the `feature/code-cleanup` pull request; then decides on pausing staging, and continues the [launch plan](LAUNCH_PLAN.md) at gate 3. Cleanup steps 3 and 4 wait until after launch.

## 1 January 2027 · Dry test and three fixes

Next action: merge `feature/prelaunch-dry-test`, then, with founder approval, pause staging and continue the [launch plan](LAUNCH_PLAN.md) at gate 3.

## 31 December · Free plan and staging retired

Next action: with founder approval, back up production by hand, pause staging, and rehearse the 66 updates on a temporary free project ([plan](LAUNCH_PLAN.md), gate 3).

## 31 December · Domain, hosting and email decisions

Founder decisions: `daavaro.com`, Hostinger for hosting, domain and DNS (no Cloudflare), Resend for sign-in email, no more staging. Next action: merge branch `feature/daavaro-domain`, then the founder sets up Resend and its DNS records ([plan](LAUNCH_PLAN.md), gate 4). Do not upload the new website before the production database is updated.

## 31 December · Launch plan

Follow the [launch plan](LAUNCH_PLAN.md). Next action: founder decides the web address, hosting, Supabase plan and first restaurant; then gate 1 (merge the open pull request, approve three staging updates).

## 31 December · Livelier guest, owner and manager screens

Review and merge `feature/lively-interface` after exact CI, then check the motion once on a real, modest phone. After that, write the launch plan.

## 31 December · Launch fixes from the full application test

Review and merge `fix/launch-items` after exact CI. With separate founder approval, apply `20261231130000` to staging after `20261231120000`, then save Co-Branded 3D there once. Production needs its own approval, a backup with a tested restore, and a hosted rehearsal of all pending updates.

## 31 December · Waiter screens and wording hidden

Merge `fix/table-phone-protection` first, then review and merge `feature/remove-waiter-parts` after exact CI. The owner should remove any waiter logins that already exist. Restaurants that allowed waiters to confirm payment should save their bill settings once.

## 31 December · One guest phone per table

Review and merge `fix/table-phone-protection` after exact CI. With separate founder approval, apply `20261231120000` to staging and repeat the two-phone and manager check on real phones. Production needs its own approval, a backup with a tested restore, and a hosted rehearsal of all pending updates.

## 29 December · Changed prices need the guest’s agreement

Review and merge `fix/error-screens-and-time-limits`, then `fix/confirm-changed-prices`. Apply `20261229120000` to staging only after founder approval, then test one changed price there. Production needs its own approval.

## 29 December · Honest error screens and time limits

Review and merge after exact CI. Founder to create a Sentry project and set `VITE_SENTRY_DSN` in hosting; no crash alerts arrive until then. Next block: ask the guest before charging a changed price (needs a migration, staging approval).

## 29 December · Daavaro name, logo and favicon

Review and merge the Daavaro branch after exact CI. Founder still to choose the Daavaro web address before QR codes are printed in bulk, and to approve changing sign-in email text and hosting names. Then start block 1 of the fix plan (honest error screens and time limits).

## 29 December · Staging structure recorded and restaurant isolation tests

Require exact CI, then review and merge the branch. Founder decisions: whether the non-owner `staff` role should keep changing restaurant settings; when to add the missing live-message trigger on staging; whether `menu-assets` is still needed. With separate approval, run `supabase/baseline/fingerprint.sql` (read-only) on production and compare. Backup scheduling, credentials, off-site destination and a restore rehearsal remain separately approved. See [baseline notes](../../supabase/baseline/README.md).

## 29 December · Database tests in CI and backup coverage

Require exact Application, Backup tool and Handoff CI, then review and merge. The staging structure and isolation step is recorded above. Backup scheduling, credentials, off-site destination and a restore rehearsal remain separately approved.

## 23 December · Premium customer loyalty stamp card

Source-only candidate on #294 (`55106c1f7bb9bc262929aa4b6eb6b0b4d7bce2e4`). Restaurant-first digital stamp card with actual earned slots, compact high-count layout, accessible progress and reward count, no earned state for unjoined guests or owner preview. Terms separated from the card; existing join/restore, award, payment, redemption and activity logic unchanged. 18 focused local tests and 11 mounted Chromium fixture cases passed; exact integration CI and separately authorized protected staging pending. See [loyalty card handoff](LOYALTY_STAMP_CARD_HANDOFF.md).


## 23 December · Verify QR print languages

After exact CI and separate founder staging approval, verify Owner QR Print designs defaults to English only, switch to English + Urdu, download each template, scan one physical actual-size sample, and confirm plain QR unchanged. Preserve existing table label and menu link; sample evidence uses example.invalid, not a real restaurant. See [QR language handoff](QR_PRINT_LANGUAGE_HANDOFF.md).

## 23 December · Explicit Analytics entitlements · Publish, Assign and owner access

Explicit immutable new publication and confirmed assignment receipts, no backfill or existing access change. Legacy/full retains previous reports; explicit None/Limited deny seven existing full endpoints; Limited receives allowlisted Overview. Actual Admin publication/assignment flows and Owner None/Limited/Full screens wired. Disposable exact-base PGlite, mounted Admin flows, all 17 full views/limited Print, downgrade guard and 18 parser/regression tests passed. Exact integration CI and separately approved protected staging still required. No activation, billing or hosted DB changes. See [backend handoff](ANALYTICS_RUNTIME_ENTITLEMENTS_HANDOFF.md).

## 23 December · Verify branded QR prints

After exact CI and founder approval to deploy to protected staging, verify signed-in Owner QR Print designs, both PDF dimensions, restaurant/table destination and plain QR preservation; physically print and scan one at actual size before bulk copies. See [QR branding handoff](QR_PRINT_BRANDING_HANDOFF.md).

## 23 December · Verify Owner Analytics print

Require exact CI and protected staging approval, then use the signed-in owner Print button and check browser print preview, chart legibility, page breaks and current detail scope. No backend changes. See [print handoff](OWNER_ANALYTICS_PRINT_HANDOFF.md).

## 23 December · Verify complete audit history

Require exact CI and founder protected staging approval before additive read-only RPC migration and frontend. Verify real count, action filter, cursor and tenant denial without creating events. No production changes. Founder follow-up removed redundant charts and metrics, restored descriptive labels and added 12 report-specific read-only detail tables with tested tenant guards. Both additive migrations and exact CI require protected staging approval. See [activity handoff](OWNER_ACTIVITY_HISTORY_HANDOFF.md).

## 23 December · Verify engagement visibility candidate

Require exact CI and safe protected-staging approval before migration, edge deployment and frontend. Verify user-visible events and role denial; preserve existing traffic configuration. No claims of conversions or production rollout. See [engagement handoff](ENGAGEMENT_ANALYTICS_HANDOFF.md).

## 23 December · Verify Analytics prototype parity

Require exact Application and Handoff CI, read-only catalog preflight and protected staging approval before additive migration, then verify real owner API, order-number filters and responsive interactive chart visuals. Continue honest telemetry and tier guards separately; no production or subscription changes. See [parity handoff](ANALYTICS_PROTOTYPE_PARITY_HANDOFF.md).
## 23 December · Owner Analytics V2

Require full Application and Handoff CI for the exact candidate. Recheck staging project/catalog, apply only additive read-only report RPC, verify owner authorization/anonymous denial and actual protected staging entry point. Preserve original published packages, no production/data changes. Promotion impressions/clicks and inline 3D events not yet collected; package activation and tier enforcement require separate safe publishing/legacy RPC policy. See [handoff](OWNER_ANALYTICS_V2_HANDOFF.md).

## 23 December · Analytics access proposal

Require exact Application/Handoff CI, additive migration preflight, and approval for protected staging only. Verify signed-in Admin dropdown and legacy state without saving real packages. Runtime Analytics gating and package publishing are separate; do not activate. Photo enforcement remains deferred with Docker off. See [handoff](PACKAGE_DRAFT_ANALYTICS_HANDOFF.md).

## 23 December · Versioned dish-photo proposal

Require exact CI, compare the additive draft migration with the current staging RPCs, and founder approval before staging. Verify Admin form without saving real drafts. Separately prove the committed upload-intent lifecycle against a disposable Storage instance with concurrency, expiry, and lost-response tests; no enforcement or existing photo cleanup until safe. See [handoff](DISH_PHOTO_DRAFT_HANDOFF.md).

## 23 December · Verify independent Offers and Promotions

Require exact Application and Handoff CI, validate the additive package checklist migration against the existing staging schema, and obtain explicit protected staging approval. Apply only the new draft validation migration before frontend; verify actual owner navigation, Offers and Promotions separation, and Admin independent selections without saving or changing published versions. Any disposable write requires its own scope. No package activation, production changes, or restaurant billing.

## 20 December · Close all-cancelled visits

Require exact Application and Handoff CI, isolated SQL fixture, and staging approval for the additive migration and frontend. Retest only the existing disposable all-cancelled visit on Table 3, confirm it is available without a bill, payment or stamp, and verify Table 2 is unchanged. No production changes.

## 20 December · Diner cart batch receipt

After exact Application and Handoff CI and protected staging approval, verify the diner cart on one separately authorized disposable order. Keep it open through confirmation and service; the live batch state must replace the send receipt. No production changes.

## 20 December · Verify the compact attention panel

After exact Application and Handoff CI and protected staging approval, open signed-in Admin Overview and try a restaurant row and All restaurants. Confirm red expiry and neutral setup labels, unchanged counts, and wrapping at narrow widths. No migrations, data writes, or production changes.

## 20 December · Verify Admin Overview and billing follow-up

Require exact-head Application and Handoff checks, isolated receipt-guard verification, and explicit protected staging approval. Apply only the additive recorded-receipt guard migration to staging before the frontend. In a signed-in session check all/both targeted directory filters, collapsed overview details, the Billing next-action view and safe controls for missing/expired agreements and recorded receipts; use disposable fixtures for any writes. Do not create or change real charges, receipts, agreements, billing, suspension, subscriptions, or production.

## 20 December · Versioned package feature checklist

Admin → Package drafts can define and compare optional features for each unpublished version. Existing versions, restaurant access, billing and subscriptions do not change. Verify the isolated database fixture and exact-head Application and Handoff CI before protected staging. Apply only the additive checklist migration to staging, then verify the deployed version and the Admin form. Publishing, subscription changes, and feature enforcement are separate work; do not represent checklist values as effective permissions.

# Next · verify staff service-request recovery

## 19 December · Staff service reconnect acceptance

Require exact Application and Project handoff checks and explicit approval before protected staging. In an authorized signed-in staging waiter session, interrupt only the service-request read, confirm Reconnecting with clearly labeled cached data, restore connectivity and verify one new disposable request appears without reloading. Confirm access loss clears the list, and no duplicate notification or write occurs. Keep backup scheduling, data, schema and production unchanged.

## 19 December · Verify complimentary dish redemption before staging

Require exact application and handoff checks plus a disposable SQL fixture. Keep the migration and frontend off hosted staging until explicitly approved. On an authorized test restaurant configure one published reward dish and use a disposable card and an idle table to prove one free ticket, duplicate protection, no bill and no payment, serve, and a separate cancel/recredit case. Verify one Android and iPhone guest flow and covered waiter plus manager visibility. Do not edit a live menu or alter existing card balances just to test.

## 19 December · Verify automatic loyalty candidate

Run exact-head app, handoff and local database checks before approval. Deploy the migration to staging before the frontend; do not run it on production. Use a disposable card and visit to verify a qualifying first-batch diner earns one stamp after paid closure with no scan, duplicate confirmation does not award again, and no card or below minimum does not award. Do not mark an actual payment or modify any existing balance for QA.

## 19 December · Verify the checkout recovery candidate

Require exact-head application and handoff CI. Use fixtures for unknown-outcome refresh and paid/closed receipt rendering; do not repeat payments for staging acceptance. On protected staging, check the existing paid PKR 210 Table 1 receipt without writing. Qualifying loyalty, role-specific checkout and device verification remain separate.

## 19 December · Verify guest and owner follow-up fixes

After exact-head CI passes, verify the approved protected staging deploy. Check English and Urdu, account navigation and reload, checkout field errors without sending, and cross-listed dish search by Urdu name and ingredient. Real sign-in email delivery, transactions and physical devices remain separate acceptance checks.

## 19 December · Verify the four-role QA candidate

Require exact-head application and handoff CI before protected staging. Retest Urdu Account, checkout options after a simulated failure, cancellation reason, owner category filters and menu link, stalled Service Monitor, independently failing order alerts, and both admin directory regressions. Real payments, physical phones and end-to-end order closure remain separate acceptance gates.

## 18 December · Admin billing usability

Verify the protected admin preview using an existing authorized session. Use isolated test restaurants for any assignment, verification, suspension, or void. Do not change real agreements or receipts for QA.

## 18 December · Staff action inbox and table workspace

Verify signed-in staging with approved disposable visits: open a new-order alert, confirm and serve, then review the correct table's bill and check closure behavior without changing production.

## 18 December · Guest cover and offer cards

Check the guest menu on a phone in English and Urdu, with/without a cover and in both themes. Verify one-photo and larger bundles, then expand inclusions before adding.

## 17 December · Actual-size QR print PDFs

Print one full-size sample of each QR design at 100%, verify its dimensions, and scan the card and both folded stand faces.

## 17 December · Keep QR Codes focused

On signed-in staging, verify Owner → QR Codes shows Print designs without a table service shortcut and that Live Operations remains accessible from the dashboard.

## 17 December · Print-ready table QR designs

From a published owner's QR Codes screen, choose a configured table and print one sample at 100%. Fold the tent and scan both faces on a real phone before a batch run.

## 17 December · Pair category dish actions

Check the paired toolbar actions on desktop and phone, including keyboard access and opening/closing the correct category picker.

## 17 December · Existing dishes in additional categories

Verify the migration is present on protected staging and confirm with authorized synthetic data that one item appears in its original category and an additional one. Remove the placement only. Do not modify real menu dishes during verification.

## 17 December · Create versus add existing dishes

In a signed-in owner test, open Menu → Add existing dish to Top Dishes. Verify search focus, select an eligible existing item in a draft, and discard without saving unless authorized. Verify Create dish still opens the editor separately.

## 17 December · Recent owner service activity

Check an existing closed visit in the signed-in owner monitor without creating or closing an order. Confirm that old orders show in Recent activity and do not inflate the live counts.

## 17 December · Owner sidebar icons

Check desktop sidebar and horizontal phone navigation for icon alignment, keyboard focus and unchanged visible labels.

## 17 December · Owner live counts and drilldowns

Verify in a signed-in owner staging session with an active ticket, an idle table and a configured waiter. Check counts and drilldowns, then switch restaurants. Do not change assignments or place an order to verify the view.

## 17 December · Diner cart scrolling

On a phone or desktop with visible scrollbars, select Takeaway in the cart and confirm the form and footer stay reachable with one scrollbar. Retest with a short landscape viewport.

## 17 December · Contextual order types

Check dropdown options from a table QR and a menu without a table, with both services enabled or disabled. Verify Dine-in points to the table and off-premise choices open the existing WhatsApp review form without sending.

## 17 December · Simpler diner checkout

In the diner cart, verify that ordinary checkout has no standalone price button. If prices cannot be verified, confirm the cart stays intact, send stays disabled, and retry restores checkout only once the current prices are verified.

## 17 December · Diner account refresh

Open Account from a QR menu and from unscoped browsing with already-authorized access. Confirm palette continuity, context on returning, and eligible order history. Email and reorder are tested in fixtures; genuine hosted delivery and customer authentication remain separate acceptance checks.

## 17 December · Kitchen stage timers

In a signed-in staging rehearsal, confirm an order that has already waited and check that To serve shows only time since confirmation. Serve it and verify the duration is frozen in history. Do not place a real order for the check.

## 15 December · Responsive guest table actions

Verify the protected guest menu with a valid table, service unavailable, and no table. Verify a touch tablet and wide desktop; do not submit a live service request or order just to check placement. Checkout work remains separate.

## 15 December · Wider menu and owner workspaces

Verify the signed-in protected owner and diner QR layouts at desktop and phone widths, including table service enabled/disabled and menu without table context. Checkout permissions and Close visit labels are a separate priority; this layout rollout does not change checkout, authentication, routing or data access.

## 15 December · Responsive table details

Check signed-in display at phone and desktop effective widths. Confirm table selection, order history, and paid-visit access without performing live orders, payment, or closure writes. Decide checkout-role policy separately.

## 15 December · In-dashboard owner service visibility

Verify the signed-in /owner experience on protected staging: check long-wait priority, table drilldown without route changes, access denial, and mobile/desktop layout. Kitchen #250 is deployed; signed-in visual acceptance remains pending. Do not generate staging orders without specific approval.

## 15 December · Compact kitchen cards and ticket timers

Table-wise uses compact expandable cards for the authorized tables. Tickets show elapsed time and text urgency without changing order or visit actions. Verify the protected candidate at phone and desktop widths and check missing timestamps and multiple tickets before any rollout.

## 15 December · Service Monitor and compact Table-wise view

After exact App and Handoff CI, verify the Owner Service Monitor switch, request and ticket drill-down, stale/error states, and staff Table-wise on narrow widths using legitimate read-only staging sessions.

## 15 December · verify Live Tickets and Orders handoff

On the exact protected candidate, use signed-in owner, manager and waiter sessions to check Live Tickets filters, Table-wise bill and visit history visibility, builder-only Orders and alert preferences in Settings. Keep payment, closure, rewards and order writes out of this read-only smoke.

## 15 December · verify Staff Overview on protected staging

Require green candidate checks and confirm that the protected Pages alias serves the resulting commit. With legitimate staff sessions, inspect both overview layouts and the Orders builder without creating live orders. Physical-device and separately approved disposable order checks remain independent.

## 10 December · verify diner rewards and feedback on protected staging

Confirm exact candidate CI and Pages deployment, then open both cards on a narrow guest menu without submitting feedback or joining. Keep physical phone, scanner and signed-in acceptance distinct. Production untouched.

## 10 December · verify owner reporting views on protected staging

After exact CI, confirm protected Pages reports the candidate. Use an existing legitimate owner session if available, validate both dates and real restaurant source totals, and don't assume privileged sign-in. Keep native phone, attached real media, supported locked-screen delivery and timed restore gates separate from design/data acceptance.

## 10 December · verify bill recovery and workload scope

Verify role-specific Live Operations when the legitimate roles are available, and retry guest bill reads on isolated fixtures. A protected rollout does not close physical phones, independent locked-screen alert delivery, a real timed restore, or external POS evidence. Continue the authorized checklist before the owner analytics phase.

## 10 December · check compact operations and diner navigation on staging

Retest manager and Owner Live Operations read-only when the legitimate roles are available. Verify mobile categories, touch-width controls, search and menu state in light/dark and RTL. Record scope of browser fixture vs real stage vs physical acceptance. Continue the original remediation checklist before broad analytics work; production and actual transactions are excluded.

## 10 December · verify table tools and paid-visit-only loyalty

Verify the protected staging diner toolbar at desktop and narrow widths, including both panel toggles and Feedback/Rewards with order hidden. Confirm the old award service remains disabled and signed-in staff no longer see receipt entry. An owner must configure actual billing terms to earn stamps; never guess tax, activate billing, change existing balances or create hosted orders without authorization.

## 10 December · verify waiter order alerts and close on protected staging

After exact Application/Handoff checks and the additive staging database migration, verify signed-in Orders count and Alerts shortcut without touching existing orders. A hosted state-change test needs separate fixture approval. Confirm paid and mismatch edge cases stay in the existing bill flow; physical-device alerts remain a separate check.

## 10 December · verify compact waiter cards on protected staging

After exact checks, retest with an already signed-in waiter and existing rows at 320 and 390 CSS px. Each table should have one card, status pills per order, collapsed cancellation and expandable history. Do not change existing staged orders for this check. A staff action timing test on a real phone remains separate.

## 10 December · verify the mobile waiter ordering candidate

After exact Application and Handoff checks pass, promote only to protected staging and retest the signed-in waiter at 320 and 390 CSS px through open options, change quantity, check alerts and dismiss without sending. Any hosted order needs an approved disposable visit. Physical QR scanning, locked-screen alerts, and other roles are separate gates.

## 10 December · verify restaurant and waiter feedback on protected staging

First verify exact CI and schema source guards. With approved disposable fixtures, exercise the closure link, general feedback, optional waiter rating, owner Feedback (averages and filters), both waiters' separate Profile ratings and editable name, with alerts still on the floor and no feedback leakage to a new guest. Do not enable feedback on an existing restaurant without explicit authorization. Existing Arsal Staging is configured off.

## 10 December · verify the waiter workboard

Use signed-in isolated waiter and manager fixtures to check unacknowledged and mixed orders, pending versus accepted service, reassigned completion, billing mismatch and the short shared-floor action. Test phone keyboard focus and narrow light/dark layouts. The broader workload-policy scenarios are in docs/ai/WAITER_WORKBOARD_SCENARIOS.md; don't enable or claim those ranking rules in this slice.

## 10 December · exercise Shared floor on protected staging

Confirm exact App/Handoff green and the installed source guards before applying the candidate. Check that Fixed tables remains default. Then use approved disposable data for a waiter claim on an uncovered table, handover of accepted service, a break with work in progress, and the paid visit separation. Phone and hosted request alert timing remain separate checks. Do not opt in an existing restaurant without authorization.

## 10 December · validate paid visits before enabling

Run exact app and handoff CI, verify private staging migration parity, then use a disposable approved restaurant and card for signed-in owner, waiter and diner acceptance. Exercise both bill entry paths, POS mismatch and review, tax, paid confirmation, same-guest closure, QR award and duplicate-card rejection. Real phone testing is separate. Never use production or mark real bills paid for QA.

## 9 December · verify the physical loyalty QR handoff

Use approved disposable cards only. On a real diner phone show a generated one-time code, then scan it from a real staff device over HTTPS. Confirm Check code remains manual; check camera denial or fallback, expiry, and both reward types. Do not use a real receipt or card and do not count synthetic raster or camera tests as physical proof.

## 9 December · verify loyalty guidance and the current-build guest closure separately

Use a newly loaded approved staging diner tab for any future disposable order: the previous unrefreshed tab loaded an older app bundle and cannot accept the current fix. Check that Table order offers the loyalty shortcut only on verified closure with rewards enabled. Do not award, redeem, record payment, join a real card, or submit feedback. The last approved Table 1 order has been served and closed; do not repeat it.

## 9 December · verify advanced-rule labels in an unsaved owner draft

Use the accepted Arsal Staging Recommendations session and leave saved settings untouched. Check that the existing advanced rule’s label and values remain the same through temporary Top Dishes changes. Discard the draft, never save.

## 9 December · check the owner’s Top Dishes with a keyboard

With a legitimate staging owner and a disposable recommendation draft, move a dish to each boundary and use Show more with over 20 eligible dishes. Focus should stay on the moving dish or start at the new result. Do not save a real recommendation configuration; native assistive technology is a separate check.

## 9 December · verify the PDF/photo availability control without uploading

Use a permitted signed-in owner to verify the availability message. Check failure and retry with disposable browser fixtures rather than disrupting hosted services. A status check must not extract, upload or save a menu.

## 9 December · verify PDF and photo save recovery

Use an explicitly authorized disposable staged menu with extraction enabled to verify the commit step. Preserve the reviewed screen while confirming the original request, and do not repeat extraction or update a real menu just to check rollout. Demo sample rows remain non-importable.

## 9 December · verify the structured menu receipt with a disposable fixture

With an authorized staging owner and disposable JSON menu, keep the review open if Save cannot be confirmed, then use “Check the same import” to verify the existing receipt. Do not start a new import or change an existing restaurant’s menu. Physical-device checks and PDF/photo extraction are separate.

## 9 December · verify receipt lookup during a separately approved service rehearsal

If a physical device or independent hosted test later has an approved disposable service request, check that an interrupted acknowledgement produces a clear result and manual retry cannot create a duplicate. Do not send a service request merely to verify that the deployment is live. Do not reuse the Table 1 order approval.

## 9 December · reconcile guest service status after reconnect

When a separately authorized staging or native-phone check already has test service requests, preserve the same tab and verify receipt updates after reconnect without sending new requests. Isolated tests covered a stuck read and leaving a table. They do not verify background phone notifications.

## 9 December · verify guest photo recovery on a phone

During the read-only physical-phone menu check, use an approved fixture whose dish or deal has a photo. Keep the menu open as the connection returns; verify that an already-visible placeholder can recover without reloading the menu. Report browser/OS, not a speed estimate. Do not alter the catalog, price, cart or orders.

## 9 December · verify first-open guest closure

Use the disposable dining rehearsal before promotion. The one approved Table 1 hosted order is complete and that authority is used. To verify this candidate with another hosted visit, use a separately approved test fixture. No historic visit, payment, loyalty or feedback submission is needed. Continue physical-phone acceptance separately.

## 8 December · dining receipt recovery

The guarded migration is already registered on protected staging. Do not replay it there. Preserve the disposable SQL evidence; actual role-based dining still needs its separately authorized hosted visit. Do not use the existing Table 1 or 2 demos to place an order.

## 8 December · guard workspace code outside guest startup

Keep the protected manifest checks while measuring cold and warm guest routes on an authorized browser and physical phone. Static build size is not a latency or field metric.

## 8 December · align dining closure and private feedback

In the one authorized disposable dining rehearsal, observe closure and the private feedback entrance in the already-open diner tab. Then use a fresh context to verify that generic feedback can be found without displaying prior order details. No second order or feedback submission is needed.

## 8 December · catalog keyboard recovery and order value evidence

On the authorized protected operator session, confirm catalog page/retry focus and open In-app order value for a legitimate restaurant. Read only: leave listings, orders and billing unchanged.

## 8 December · owner operations range reentry

In hosted owner acceptance, compare the old and new periods, then rapidly switch 7 to 30 to 7 days under ordinary network conditions. No data edit is required.

## 8 December · owner operations retry and analytics rehearsal

Verify the current protected owner Analytics page with an authorized signed-in owner, including 7/30 days, independent reports and keyboard Retry. The isolated rehearsal is not hosted acceptance.

## 8 December · current checkout review and venue-scoped QR

Verify takeover-free preview with an authorized disposable venue on protected staging. Do not open WhatsApp or place an order. Verify physical print and scan separately when an approved phone is ready.

## 8 December · distinguish backup identity from freshness

Keep scheduled capture inactive. Verify freshness, independent key custody and a timed disposable restore only through the separately approved runbook.

## 8 December · diner table status and staff post-action recovery

Use legitimate current diner and staff roles with an authorized disposable visit. Compare the closure and confirm that retries only reload the current status. Do not disrupt the hosted network, mutate real restaurant data, or submit a real order.

## 8 December · reconcile acknowledged orders when diners close the cart

Verify on an authorized disposable table with separate diner and waiter sessions. Compare the acknowledged batch and remaining draft. Do not submit real orders or treat the isolated checks as hosted acceptance.

## 8 December · admin listing reports retry focus

Verify listing-report recovery with a legitimate staging operator and a suitable existing fixture. Do not induce a hosted failure or change any report or moderation decision.

## 8 December · assisted catalog retry and immediate diner acknowledgement

Use a legitimate assisted-order staging role to verify correctly scoped catalog reads. Use an authorized disposable table before trying any confirmed order scenario. Do not submit a real order, change staff assignment, or treat isolated component tests as current hosted role proof.

## 8 December · owner price clarity and operations read recovery

Use an authorized owner synthetic draft to verify blank, intentional zero and decimal inputs without saving real prices. Use an authorized read-only operator fixture to check operations diagnostics recovery; do not deliberately interrupt staging. Actual signed-in and device checks remain open.

## 8 December · staff floor freshness and guest bundle focus

Use a legitimate staging staff session to check the current Tables overview; no real orders or service actions are needed. Check the meal bundle by keyboard on an authorized synthetic draft only. Browser/device acceptance is distinct from isolated component tests.

## 8 December · report pagination recovery

Use a legitimate staging owner or operator role on an approved fixture to verify report pagination and keyboard/screen-reader behavior. The local simulations do not establish hosted acceptance; no feedback, listing, or moderation changes are required.

## 8 December · loyalty activity refresh ownership

Verify the activity feed on a permitted test card when hosted customer access is available. Use the existing read controls only; no purchase, stamp, redemption or account change is needed for the refresh test.

## 8 December · staff roster and admin status recovery

Verify Team refresh and Guest Activity with legitimate signed-in staging fixtures, not live assignments. Alternate routing remains off; screen-reader and true managed transport checks remain separate.

## 8 December · table-service retry and applied catalog search

Verify a temporarily interrupted Table 2 availability read without submitting a service request. For Catalog Review use a legitimate operator’s signed-in staging fixture and test draft/apply/retry/clear. No hosted signed-in acceptance is implied.

## 8 December · accessible owner chart labels

Check owner chart navigation and labels in the legitimate signed-in screen-reader session. Rendered label tests do not prove spoken output on a physical device.

## 8 December · keyboard focus through checkout and analytics

Verify checkout review without opening or sending WhatsApp, then verify the owner range shortcut in a legitimate signed-in staging session. Screen-reader and physical-phone acceptance are separate.

## 8 December · structured import receipt recovery

Verify the import flow in a legitimate signed-in staging owner session with a disposable fixture before claiming hosted acceptance. For a lost response, verify the existing receipt rather than submitting the same selection as a new import. Page reload recovery remains out of scope.

## 8 December · order value report recovery

Confirm report period switching and keyboard recovery in a legitimate signed-in staging operator session. Do not count synthetic fixtures as hosted evidence or treat in-app amounts as collected sales.

## 8 December · clean replay requires an explicit baseline

Define a reproducible data-free bootstrap with necessary platform schemas before testing a clean replay in an authorized disposable target. Compare final schema, then decide whether any history mapping change is warranted.

## 8 December · accessible owner promotion dialog

Verify the owner promotion dialog in a legitimate signed-in host and on a small physical screen. Do not equate isolated keyboard checks to full accessibility conformance.

## 8 December · intent-only report form and staging schema evidence

Verify the signed-in report form against an authorized fixture without submitting a real report. For migration readiness, run a fully isolated Supabase replay before considering any hosted migration-history changes.

## 8 December · independent restaurant support checks

Verify the support disclosures with a legitimate signed-in staging operator. Explicit report controls still require their own action; no billing change is part of this verification.

## 8 December · owner feedback filters and response details

Verify the owner view with authorized read-only feedback fixtures. A longer trend view would require a separately scoped, consistently bucketed aggregate rather than estimating from the first page.

## 8 December · subscription wording and poster recovery

Use authorized operator QA to verify wording without saving charges or subscriptions. Test poster recovery in an isolated throttled fixture and measure actual browser behavior before attributing real performance gains.

## 8 December · review loyalty changes before saving

Verify the staged owner view using a legitimate signed-in role, without modifying a real rewards program. Actual earn/redeem acceptance still requires authorized qualifying test data.

## 8 December · offline synthetic restore rehearsal

Independently verify current offsite backup recency, key access on a clean approved replacement machine, and timed managed-service recovery separately. Do not enable backup scheduling or open actual private backup data as part of this synthetic rehearsal.

## 8 December · read-only package impact preview

Verify with a legitimate signed-in operator. Actual feature package decisions, renewal/proration, new grace policy and commercial actions remain separate.

## 8 December · defer dish-detail startup JavaScript

Confirm direct dish link, back-to-same-table flow and keyboard recovery after a failed chunk in an authorized browser fixture. Measure actual browser and physical device timings separately.

## 8 December · separate complimentary and paid water

Confirm legacy service still works and paid water follows the expected dish options with protected synthetic fixtures. Leave real table orders and hosted tenant settings untouched during quality checks.

## 8 December · operator package drafts and foreground alert tone

Apply only the additive package-drafts migration to protected staging after exact CI and SQL checks; keep package publication, assignment and billing out of scope for this slice. Verify alert device audio and locked-screen behavior separately.

## 8 December · inline 3D identity and readable imports

Verify saved branding propagation and real file review on protected staging using only approved disposable fixtures; native phone AR and actual extraction accuracy remain separate.

## 8 December · visit feedback and owner insights

Verify the closed-visit feedback link with synthetic served data and recheck the owner analytics drill-downs on protected staging. Keep payment, actual sales and loyalty qualification unverified until supported by appropriate fixtures.

## 8 December · clearer restaurant rewards entry

Check staged English/Urdu and narrow browser treatment with a configured loyalty program. F07 private feedback after table closure remains separate from loyalty qualification; no fake receipts or automatic stamps.

## 8 December · offer imagery from the current menu

Check a synthetic offer with real approved dish imagery on narrow and wide staging screens, plus no-photo fallback. Preserve current pricing and publication rules.

## 8 December · table workspace and curated Top Dishes

After exact CI, verify separate authorized owner and manager roles in protected staging without submitting changes to existing records. Keep waiter assignment behavior and payout eligibility separate.

## 8 December · distinct checkout modes

After protected CI, verify mode switching, required contact/address fields, price review and no table information in off-premise drafts. Do not open or send real WhatsApp messages in QA.

## 8 December · compact table tools and bilingual card interactions

Verify the protected preview and real 320/390 px list/grid with long Urdu titles, plus table switching and order status. Remain read-only: no diner orders or service requests. Continue distinct checkout, staff and owner workstreams.

## 8 December · listings without categories

On the exact protected preview, verify the synthetic restaurant menu root and public listing as a diner. Confirm the Other items group, dish links, and no checkout/tenant changes.

## 8 December · in-app order-value summary

After CI and the exact protected-preview rollout, verify the selected restaurant’s 7- and 30-day aggregate from a signed-in QA session without submitting, editing, or settling any orders.

## 7 December · reversible listing holds

Verify exact migration, app/continuity CI and protected preview separately. Run real hold/lift only on a dedicated disposable listing with a signed-in test report; no existing tenant mutations. Later, add a read-only aggregate of in-app order value, with clear payment/settlement limitations. Recheck the synthetic Catalog Review public preview error, distinct desktop-role acceptance and the physical-phone checks.

## 7 December · private listing reports

Verify the signed-in report form and operator inbox without sending a report against an existing tenant. For the next slice, implement a reviewed, reversible listing hold that also protects direct items and new order paths; no suspension or public takedown occurs through reporting alone.

## 7 December · read-only catalog review

Verify Catalog Review signed in using a synthetic restaurant. Next design the diner report inbox and reversible item hold with a defined permission, reasons, audit history, and synthetic test cases. Do not label order values as paid sales.

## 7 December · restaurant attention queue

After exact staging rollout, verify the queue and one-click restaurant directory with the signed-in synthetic operator. Separately track unsuccessful imports only once a reliable server-side failure record exists. Billing writes, separate staff roles and physical devices remain open.

## 7 December · reject incomplete admin reports safely

The overview, directory and detail screens now show a retryable error when essential data is missing or a detail response names a different restaurant. Empty reports and actual zeroes remain distinct from incomplete data. Local typecheck and 58 focused checks, including actual React portal simulations, passed. No data or permissions changed.

## 7 December · recover old restaurant directory bookmarks

Invalid bookmark filters now use the directory defaults instead of getting stuck in Retry. If the result count shrinks, an out-of-range page returns to the last available page and replaces the obsolete URL without clearing the search. Seventeen focused checks, including local simulated navigation, passed. No database changes.

## 7 December · recover from stalled admin workspace reports

The platform overview, restaurant directory and details now stop waiting when a report stalls, explain which report timed out, and enable retry. Existing account access, package and billing checks stay separate. Local verification covered all three paths, successful retry, and a previous restaurant response settling after navigation. No database changes.

## 7 December · test staff browser alerts without a guest request

Staff with browser permission can request a silent local test from the open staff page. The UI distinguishes a browser refusing the test from a request accepted by the browser, which is not proof the notification appeared. No guest data, requests, push subscriptions or database writes. Phone lock-screen and sound acceptance remain open. Ten focused tests passed.

## 7 December · show recorded guest activity without diner details

The restaurant support checks can now show recorded menu opens, dish views, AR starts and AR failures from the preceding 168 hours. Repeated events count; zero does not establish no use. No event rows, unique guest counts, conversion or playback rates are exposed. Forty-seven focused app tests and eleven isolated SQL assertions passed.

## 7 December · show photo and Urdu dish-name coverage

Menu diagnostics now count available dishes with neither a configured poster nor a same-restaurant gallery reference, and dishes that use their original name when the Urdu menu is shown. These are setup counts, not file delivery or translation quality tests. Existing admin access and tenant records are unchanged. Forty-five focused app checks and ten isolated SQL assertions passed.

## 7 December · recover unavailable billing details

The admin billing screen rejects incomplete history or amount data, bounds stalled reads, and lets operators retry core billing separately from financial totals. The last loaded detail remains visible on a transient refresh failure, with new actions disabled; the same already captured request can still be retried. Fifty-four focused tests and a helper type check passed. No billing records or permissions were changed.

## 7 December · explain effective access without changing it

The admin Subscription panel distinguishes demos, legacy access, unassigned limits, and missing data using the server’s effective status and flags. It no longer labels a missing limit as legacy or missing access as off. This is display-only; agreement, enforcement and payment actions are unchanged. Thirteen focused checks passed.

## 7 December · group restaurant support checks

Read-only diagnostics now live under one keyboard-operable disclosure, separate from billing. Collapsing it preserves results for the current restaurant. The prior AR release was verified by a signed-in operator on a synthetic restaurant: one available dish switched on, one approved active model, zero missing approved links. This does not establish phone playback.

## 7 December · distinguish AR switches from approved model links

Read-only per-restaurant AR diagnostics count available dishes with AR on and an approved active model bound to the same dish and restaurant. Forty focused application tests and eleven isolated SQL assertions passed. File availability and device playback remain separate.

## 7 December · add read-only guest feature configuration checks

A selected restaurant now shows whether loyalty, private feedback, a public review link, and recommendations are configured, plus the number of enabled non-archived offers. It does not expose review URLs, guest records, rules, or transactions. Thirty-five focused tests and eight isolated SQL assertions passed.

## 7 December · add read-only order, service and staffing visibility

Selected restaurant diagnostics show new order batches over 24 hours, currently open service requests under 4 hours and configured waiter availability. The snapshot uses only aggregates and the existing operator MFA gate. Thirty-three focused tests and 13 isolated PostgreSQL assertions passed.

## 7 December · add read-only menu, QR setup and import diagnostics

Restaurant operators can request a timestamped snapshot of publication, table-service configuration, available dishes and saved import counts. The snapshot is separate from billing. It uses the existing operator MFA gate and returns only counts and configuration, not table labels, imported contents or customer records. Thirty focused UI/data-boundary tests and nine isolated PostgreSQL assertions passed. Hosted verification remains separate.

## 7 December · keep billing history available when totals fail

The restaurant’s all-time financial totals now load and retry separately. A report failure shows unavailable instead of zero without hiding the subscription, support snapshot, or billing history. Twenty-eight focused mocked and SSR checks passed.

## 7 December · restore independent package catalog loading

The versioned package catalog loads and retries independently from the portfolio, directory and individual restaurant details. Missing or malformed package data never blocks read-only operations, and assignment requires a published selection. Twenty-five focused tests passed. No operator grants, schema or billing records changed.

## 7 December · show a read-only restaurant support snapshot

Operator details now distinguish publication, effective menu and AR entitlement, currently available menu items, enabled AR switches, and aggregate restaurant memberships. The snapshot uses only existing report fields and never treats missing data as zero. Three SSR and 24 focused checks passed. It does not measure shifts or verify AR playback.

## 7 December · make platform totals open the matching restaurant list

The portfolio cards show global totals. Their directory shortcuts now clear retained search and publication filters and reset to the first page with the intended subscription filter. Back navigation preserves prior URL state. Twenty-one focused operator and navigation tests passed.

## 7 December · recover from a stalled operator access check

An unresponsive operator session, access check or MFA-method lookup now surfaces an explicit Retry after 12 seconds instead of leaving the portal on Checking operator access. No change to who can sign in, what an operator may see, or the MFA requirement. Sixteen focused operator tests passed; protected browser review remains open.

## 7 December · separate workspace reads from package catalog

The platform overview and tenant directory now request only their own reports. The restaurant detail keeps its existing package lookup and security checks. Thirteen focused operator tests passed in isolation; signed-in staging acceptance is still open. See `docs/ai/FOODLANTERN_ADMIN_AUDIT.md` for the wider portal coverage and next sequence.

On the same read-only QA fixture, choose three portions of a configurable dish, open customization and cancel. Confirm focus and the three-unit preview both survive, without adding to the cart.

In read-only test-table acceptance, open a configurable dish from its details, change quantity, then open customization and close it. Verify the top dialog is interactable and focus returns without adding to the cart.

On a designated test table only, choose multiple units of a configurable dish and verify the quantity-aware options preview. Do not confirm the cart or place a hosted order.

During read-only menu acceptance, check a dish with absent images and one with actual galleries. Verify the messages match what loads. Do not regard this as native 3D/AR acceptance.

On the authorized read-only customer fixture, switch test tables during a slow menu response and preserve draft isolation. Do not submit an order. Review real signed-in reorder separately.

In read-only phone acceptance, open valid and unknown synthetic QR links on a slower connection. A link should show Loading first, then its own menu or correction, without an outdated menu error.

In authorized read-only owner acceptance, open a test menu with archived/category/search filters and switch to a different restaurant. Confirm the next restaurant shows its active dishes without the previous search.

On an authorized isolated staff fixture only, check the workspace after a confirmed membership change, independently from ordinary reconnects. This change does not grant roles, change access, or modify staff records.

In authorized read-only owner acceptance, switch between eligible restaurant memberships while on a management tab unavailable to the second membership. Confirm Overview appears, with no access or restaurant changes.

On the authorized guest acceptance path, search one test menu then open another in the same tab. Verify the second opens unfiltered while a same-menu dish visit keeps the original query.

Verify that a genuine empty menu is distinct from an unavailable read, and a failed menu response offers a retry without forgetting the QR context or stored draft.

In read-only QR acceptance, verify a correct-format unknown restaurant code offers correction, with no demo shortcut; a failed connection should keep its original QR context on Retry.

For the existing supervised QR acceptance, compare unambiguous and conflicting links on test devices without placing an order. Confirm guests are told to rescan only when their link disagrees about the table.

On an isolated fixture, verify a dropped offers response leaves the base menu readable and directs diners to recheck prices before ordering. Do not place an order or change staging offers.

For a legitimate isolated owner fixture, interrupt a recommendation settings load or save. Confirm retries are explicit, drafts stay available, and no failure is shown as a saved change. Do not use an existing restaurant for a hosted write.

With a legitimate owner session only, open recommendations and request dish-view ideas. Review which available dishes the existing report suggests and confirm that drafting doesn't alter the published guest menu. Do not save or change an existing restaurant as part of read-only acceptance.

On a legitimate owner session, keyboard through the Offers and Recommendations dropdowns in both modes without saving any changes. Check focus and actual option readability on desktop and on the planned phone run.

Verify that valid menu suggestions continue to load on the dish and cart, and that a temporary suggestions failure does not interrupt ordering. Use only existing safe fixtures and do not submit an order.

With a legitimate signed-in owner, compare the 7-day and 30-day operations summaries and status breakdowns. Empty data and unavailable data must remain distinct; this is not a revenue or settled-purchase check.

With an isolated staff queue, compare the Alerts badge to distinct pending and overdue accepted requests. Expired history should stay readable without generating a new alert; do not modify existing hosted records.

When the phone test is authorized and ready, verify foreground alert visibility and page chime separately. Record the actual locked-screen outcome without inferring delivery from browser permission. Do not use existing tables or waiters.

With legitimate loyalty staff access, verify the workspace hides the previous restaurant's form when changing a route and can retry an interrupted access read. No award, redemption, settled receipt, or financial action is part of this check.

Using legitimate staff access on a disposable fixture only, verify the queue distinguishes connection loss from access changes, and that an uncertain confirmation or close does not falsely change the order. Do not use real orders.

Use an authorized isolated waiter only to verify display name and availability outcomes after a dropped response; preserve known settings and allow retry. Do not change a working staff account.

On an authorized isolated signed-in manager fixture, test failed roster reads and distinguish a confirmed write from an unconfirmed transfer or timing change. Leave existing staging tables, staff, settings and production untouched.

With authorized staff access, distinguish a failed workspace load from an empty restaurant list, verify retry and reconnect, and confirm the displayed restaurant stays correct. No invitation or request changes.

With a legitimate signed-in staff fixture, interrupt an isolated action response, confirm a clear message and refreshed queue, then recheck the actual status before any retry. Do not change existing requests.

On an authorized isolated test table only, interrupt a service response and reload the tab. Retrying that service kind should retain the same request attempt, while different tables or kinds stay independent. Do not call staff on existing tables.

For nested dialog acceptance, dismiss a product option dialog after its trigger has been replaced. Confirm focus remains within the open menu/cart dialog with real Tab and Shift+Tab. Do not send an order.

On a real phone, follow an active category near both scroll boundaries to verify it stays visible without artificial displacement. Compare layout with and without arrows.

Check the customer header, search, and category focus outlines in both themes and confirm reduced-motion scrolling with the browser's preference enabled. Native screen reader and phone coverage remain separate.

Verify search focus remains in the field after clearing and that the share UI reports a blocked clipboard accurately. Check the correct restaurant/table on the selectable link without sending it or opening an external app. Native devices are separate.

For customer category accessibility, check both ends by keyboard at a narrow viewport, then compare real touch scrolling and screen-reader announcements. Keep native device verification separate.

Verify that the owner preview follows the most recent pasted or selected JSON instead of a slower prior file. Use synthetic local inputs and do not submit to an existing restaurant.

For owner menu-price acceptance, preview an isolated synthetic structured document with decimal dish/size/add-on prices and verify the exact values. Do not save into a current restaurant.

Verify structured import retry only on a newly authorized isolated owner fixture. An interrupted response must retain checked rows and the retry must show the original server receipt without repeating the import. Do not save files into a current restaurant.

Verify an unavailable shared dish URL in an authorized protected menu shows its own recovery, returns to the same table, and is distinct from a truly unavailable menu. No menu or cart mutations.

For WhatsApp acceptance, review an isolated guest draft without opening or sending it, interrupt a later price check and confirm the link is hidden. Regain connection and re-review the unchanged selection. Do not contact a restaurant.

For cart pricing acceptance on an authorized isolated draft, interrupt the price read, verify the bundle and retry control remain without submitting, then regain the connection and verify a successful review. Do not touch existing orders or use the production environment.

For guest receipt acceptance, use only an authorized isolated fixture. A dropped response must preserve the guest cart, and retrying the same selection must resolve the same order without sending it twice. Do not mutate a current staging table or place an order as part of preview verification.

On the protected demo, switch a bilingual restaurant to Urdu, open a dish and the cart, and verify suggestions show the published Urdu dish name where one exists. Do not submit an order; confirm native layout separately.

For optional recommendations, use a disposable restaurant with an existing configured plan to confirm that the cart or dish retries after reopening after an interrupted read; ensure the plain menu does not issue the optional request. Hosted request measurements and analytics integration remain separate.

For customer link entry, use the protected staging homepage to paste a menu link for the same site and confirm the displayed table, without changing its order or opening a session. Keep actual phone camera and QR scanning separate.

For QR acceptance, generate a code for an authorized new staging test table and scan it on Android and iPhone. Confirm the correct restaurant and table before printing; do not use an existing table for mutations.

On legitimate protected staging, switch between two authorized owner restaurants without modifying any menu. Verify only the selected restaurant appears, and a refresh error is distinct from an empty menu. Recheck an authorized synthetic menu import while the same menu reloads.

Recheck customer history on protected staging once a legitimate signed-in fixture is available. Test one populated and one empty restaurant, retry after a dropped connection, and open Reorder without sending an order.

Verify bundle recommendation and replacement through an authorized isolated diner cart. A dish with a preparation instruction must be kept, and a normal matching selection should still allow replacement. Do not submit an order.

On an authorized staging fixture, verify switching restaurant, removing a selected synthetic category, and navigating the category/status controls by keyboard and at phone width in light and dark. Do not remove any existing categories.

Verify owner navigation on the protected build with a keyboard and at phone width. Check reaching each boundary, focus retention, horizontal swiping and active-page announcements.

Verify empty and partial reorders from genuine signed-in staging order history on an isolated fixture. Confirm the existing table cart is retained; no order is sent by Reorder.

For favorites, require green app checks and verify from a legitimate isolated signed-in user. Test add/remove with guest and account lists intentionally different; retain actual cross-device synchronization as a distinct acceptance check.

After the current staged candidate passes full CI, verify analytics range switching in a legitimate signed-in owner session with sample data. No production or billing changes.

Recheck the diner service recovery on a legitimate protected staging fixture only after green CI. Do not send requests to existing tables. Actual phone, intermittent mobile network, and notification results remain separate.

After deploying the staff request recovery fix, verify with an authorized isolated staff browser session and no existing request mutations. Native phone notification and screen-lock acceptance remain separate.

For alert grouping, verify green app/continuity checks. In a future authorized staff UI fixture, check simultaneous arrivals and multiple escalations with the page open. Keep permission and phone-lock behavior separate; don't send hosted notification fixtures without distinct approval.

For the staff assignment guard, run `node assignment-proof.mjs` in `scripts/admin/cart-session-qa` after installing its pinned dependencies. Review the additive migration, require green combined CI and separately verify on a new isolated staging table if that rollout is authorized. Do not change existing table assignments.

1. Verify the exact integrated commitment and run the isolated cart SQL fixture plus combined app and continuity CI.
2. Check definitions against staging; apply the reviewed additive migration before advancing the staging branch. Verify the migration and the exact protected Pages deployment. Do not touch production.
3. Keep hosted staff/cart smoke and physical-phone acceptance separate. Do not modify existing orders or start the phone fixture before the device test is ready.

# Next · validate the idle cart patch before rollout

1. Run `npm ci --ignore-scripts` and `npm test` in `scripts/admin/cart-session-qa` for the isolated SQL proof. Require full application and continuity CI as separate checks.
2. Only after staging schema rollout is approved, apply the additive migration before publishing the new cart bundle. The old RPC remains for cached clients; their legacy empty rows are hidden from the staff queue/workload. Frontend rollback can use that old RPC without reverting the migration.
3. Retest a new isolated staging table: opening/abandoning creates no session; first Send creates one; another open cart joins the same table; assigned waiter can serve and manager can close. Real phones and hosted tests are separate gates. Do not modify the original Table 2 or production.

# Next · verify staff option changes

1. Require green application and handoff checks for the draft. In a legitimate protected staging staff session, use an isolated draft to switch between two portions, clear an optional extra, and verify the resulting line before sending. A hosted order is not necessary.
2. Local DOM results do not replace native keyboard, touch, and hosted catalog checks. Staging remains unchanged by this draft.

# Next · verify staff submission

1. Require green application and handoff checks before considering a protected preview. Test the two disabled staff Send controls and visible correction on a scoped staging draft without submitting a hosted order.
2. Synthetic local tests cover missing acknowledgements and draft retention. No hosted orders, data or schema changes are required by this verification.

# Next · verify staff order refresh ordering

1. After draft checks are green, use an isolated authorized fixture to verify that an older queue refresh cannot undo a more recent order status. Keep existing staged orders and production untouched.
2. Check the waiter and manager views separately from native phone acceptance.

# Next · verify optional menu requests

1. Compare fresh protected QR menu browse versus opening a dish or cart. Expect no restaurant recommendation request until it can be used. On a dish or cart, check that configured results can appear and a different restaurant never inherits an old result.
2. Treat skipped requests and build payload as engineering metrics, not physical QR-to-menu timings. Keep mobile tests separate.

# Next · verify guest order-limit feedback

1. Require green application and continuity CI. Promote only through the known protected staging branch; pin the deployed commit. Check an isolated oversized guest draft without submitting any hosted order. Reduce it and verify the size notice clears without losing the other items.
2. Real-phone AR and two-diner checks remain distinct. The founder will supply device results; start the approved nonfinancial demo access window only when needed for that test. Preserve the original Table 2 records and production.

# Next · localized menu retest

1. On verified staging, retest English and Urdu at 360 and 390 pixels: translated headings and cards should read right to left, fallback and English chrome should remain readable, and the page should not overflow horizontally.
2. Keep actual mobile screen reader/AR and simultaneous-device acceptance separate. No staged orders are needed for this retest.

# Next · verify recovery coverage before enabling backups

1. Review the stage-only recovery tool changes and keep the schedule inactive. Run a timed disposable Supabase restore with synthetic data and current schema versions, using reviewed local PostgreSQL/Supabase toolchain.
2. Confirm designated backup role reads every included schema, independent key custody and alerts separately. Do not grant permissions or connect a hosted production target through the restore workflow.
3. See [program release gates](REMEDIATION_PROGRAM.md) for remaining device and finance acceptance.

# Next · retest closed session visibility

- On the existing Table 2 route, reopen the read-only status and verify closed history is not shown as a current order and no new session is started. Continue role/device gates without mutating the staged test data.

# Next · after Table 2 hosted acceptance

1. Verify the independent customer status view on protected staging without reopening closed Table 2 or making a new order.
2. Continue [program gates](REMEDIATION_PROGRAM.md): physical iOS/Android, multi-device turnover, accessibility, notifications, scoped design, isolated migration replay and operational recovery. Customer retention and privileged billing remain separate.

# Next · verify read-only customer status

- Finish the existing staged Table 2 flow before changing its preview version. Then verify that reopening status with an empty cart does not open a new dining session after closure.

# Next · accept table-scoped customer drafts

1. Confirm in the browser: Table 2 starts with its own draft, and the original saved menu draft is still retrievable without transferring it.
2. Run the authorized synthetic Table 2 customer → waiter → manager/owner lifecycle via normal sequential staging sign-in. Preserve Table 1, re-hide the fixture and close only the new test session.
3. Continue other [program gates](REMEDIATION_PROGRAM.md) independently.

# Next · engineering program acceptance

1. Record exact candidate CI and verify protected preview only. Repeat reversible customer and staff draft regressions before closing these findings.
2. In separate authorized browser profiles, run the clean Table 2 customer → waiter → manager/owner scenario; no test is submitted while the only customer profile contains an existing Table 1 cart.
3. Continue [program exit criteria](REMEDIATION_PROGRAM.md): physical devices, commercial roles and policy, isolated migration replay, performance field measurements, and recovery evidence.

# Next · independently retest the assisted-order draft

- Use only the isolated synthetic dish. Verify both extras before each Add, compare both directions, and confirm one row of quantity two. Discard without submitting and hide the fixture after the test.
- Verify disabled required options no longer prevent a staff draft; use only a synthetic owner fixture, preserve existing orders and production.

# Next · stage the master audit remediation candidate

1. Verify full application and continuity CI and publish only to the existing protected commercial-demo preview. Record exact deployed commit.
2. Smoke the visible staging fixes. Keep official dish photos, clean multi-role ordering, physical phones, exact migration replay and timed restore open until measured.
3. See [remediation ledger](REMEDIATION_BACKLOG.md) for scope and remaining gates. Do not deploy to production.

# Next · confirm staging order validation fixes

1. Require successful application and continuity workflows, then publish only to the protected commercial-demo staging preview.
2. Verify restored cart handling and canonical staff draft line identity in the browser using only suitable synthetic staging fixtures; do not modify existing customer orders. Keep physical-device and migration reconciliation gates open.

# Next · verify and publish the staging recovery candidate

1. Require the full application and continuity checks on the candidate. Publish only to the existing protected commercial-demo preview, built against isolated staging.
2. Verify current preview deployment and test broken-link recovery, the cart retry control and the restored open queue in the authorized test role. Do not change production or merge the demo into main.

## Earlier handoff

# Next steps — Zaqoota

## Active
1. Complete the direct waiter authorization check only when the existing authenticated Edge waiter session is accessible: verify assigned Table 1 and denied unassigned Table 3 with the fixed staging diagnostic, then remove it and confirm the clean preview. Do not repeat accepted owner queue denials, owner Live operations navigation, or customer-to-manager request workflows.
2. Customer account: sign-in and email display are personally verified. Keep favorites persistence/sync, private order history, current-price reorder, customer privacy and sign-out isolation open until actual customer sessions exercise them.
3. Verify actual foreground browser notification receipt only in a browser with a supported Notification API. Existing polling/status behavior is not proof of OS alert delivery; locked-phone delivery remains unverified.
4. Prepare a controlled restaurant demo using the verified customer-to-staff flow and owner analytics. Label POS billing, background alerts and unverified account features as limitations; address missing synthetic menu photos before a commercial presentation.
5. Keep draft PR #58 open/unmerged, staging isolated, and preserve `dist-build-check/` and `mock-menu-upload.png`.

## Verified this checkpoint · 1 December 2026
- A fixed-purpose diagnostic on preview commit `7f9221f` used each real owner session and the ordinary app Supabase client. Arsal and M3 each read their own service queue; the other tenant’s read returned explicit Postgres `42501`. The diagnostic returned only statuses/codes. The waiter click was interrupted by browser input before results arrived; no waiter denial is claimed. The temporary QA page was removed from the final application checkpoint.
- Authenticated Arsal Staging owner Analytics loaded at 7 and 30 UTC day ranges. The live page showed recorded menu/dish activity and bounded order, service, feedback, loyalty and response metrics with explicit POS/revenue caveats.
- Authenticated M3 owner Analytics was already verified for both ranges. The Arsal owner floor view showed seven tables and the waiter assigned to Tables 1–2; the authenticated waiter view exposed only Tables 1–2, even with an M3 restaurant ID in the route. This is role-scoped UI evidence, not direct server rejection evidence.
- Prior disposable PGlite authorization/date-window/empty-state fixture and focused analytics tests/build remain valid. The live staff-queue cross-tenant boundary passed for both owners; direct waiter unassigned-table and cross-tenant RPC checks remain open.
- Existing synthetic customer request workflow was already demonstrated; no new requests were created. No notification receipt, physical-phone testing, customer favorites/history/reorder or production action occurred in this checkpoint.

## Commercial demonstration path
1. Owner: open `/owner` → Analytics; show 7/30-day activity and explain that orders are not settled sales.
2. Customer: open `https://codex-commercial-demo.zaqoota-app.pages.dev/m/fdf1f480?t=1`; demonstrate menu discovery, a customization, an offer/bundle and bilingual switching. Use only synthetic staging data.
3. Staff: open `/staff`; show the role-appropriate workspace and assigned-table view. The Table 1 request lifecycle was already demonstrated; do not create another request for the demo.
4. Label AI extraction as mock, WhatsApp as review-and-handoff, and browser polling as foreground-only. Do not claim guaranteed alerts, POS settlement or physical-phone acceptance.
5. Before commercial presentation, replace synthetic “No photo” placeholders with legitimate restaurant photography and review the menu at real phone size.
## Parked / Later
- Reliable background/locked-phone notifications, Web Push, final POS billing, recommendation attribution, physical-phone acceptance and genuine menu photos.
- Do not merge PR #58 or modify production. No staging migration was applied in this checkpoint.

