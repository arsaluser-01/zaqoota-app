# Zaqoota project state

## 1 January 2027 · Production trial passed

With founder approval, the [release command](docs/ai/PRODUCTION_UPDATE.md) ran in trial mode on production from commit `9508a4f`. All 66 updates applied to the real database and Supabase's own services, the final structure matched the tested one, the counts of restaurants, dishes and files were unchanged, and everything was then undone. A separate read-only check afterwards found production as before: 27 recorded updates, no new areas, 3 restaurants and 8 dishes. The founder typed the password; it was not shared or stored. The updates are not applied. The website, server functions, sign-in and phone tests are not covered by the trial.

## 1 January 2027 · Release command ready

Added [one command](docs/ai/PRODUCTION_UPDATE.md) that applies the 66 waiting updates to production as a single change, all or none, and a trial mode that does the same work and then undoes it. It refuses an unexpected starting structure or history, and checks the final structure and the number of restaurants, dishes and files before saving. Tested on a throwaway PostgreSQL 17.5 with a login that has no admin rights: trial, release, repeat (refused) and a connection cut halfway (nothing changed). That test also found that the Windows database program drops line endings some updates need, so each step now travels encoded; all 66 were recorded exactly. A new database test covers failure, lost data and unexpected structure. Not run against production; the pooler connection and Supabase's own services are untested until the trial. No production change.

## 1 January 2027 · Updates practised, no backup

Founder decided to update the existing production project rather than start a new one, and to take no backup first because nothing there is worth keeping. Read-only check: production's structure matches the code up to its last applied update, apart from the old `menu-assets` file area. All 66 waiting updates then applied in order to a local copy starting from production's exact functions, with similar made-up data, and ended in the tested structure with the restaurants, dishes, models and promotions intact. The run fails partway if the line endings are wrong, so the release needs a command that keeps them. Production also allows the live-message access rules that staging never ran. Limits: Supabase's own services were simplified and production's real rows were not used. Without a backup, a failed release can only be fixed forward. Phone tests move to production after the release, before any restaurant opens ([plan](docs/ai/LAUNCH_PLAN.md)). No production change.

## 1 January 2027 · Production backup prepared

Founder approved preparing, not running, the production backup. Read-only check of production: 15 MB database, 52 files (326 MB) in five areas including `menu-assets`, no unknown app areas, custom roles or stored vault secrets, so the existing tool covers it. Added `capture-verified`, which takes an encrypted backup and then opens it again, a PowerShell script that asks for secrets hidden and keeps backup and key outside the project, support for Supabase's newer secret keys, and [the steps](docs/ai/PRODUCTION_BACKUP.md). Tested on Windows with PostgreSQL 17 against a throwaway local database and file server: two backups, a restore with identical data, no write requests, unreadable without the key, and clean failure. The script was not run against production, so the pooler connection and real keys are untested. Supabase also says it will retire the older `anon` and `service_role` keys in early 2027; check which kind the app uses before release. No production change.

## 1 January 2027 · Staging paused

PR 309 is merged (`11a189f`). With founder approval, the Supabase project `zaqoota-staging` was paused, not deleted, and read back as inactive; production read back healthy. Supabase keeps a paused free project restorable for one year, so until about 1 January 2028. Old staging preview addresses no longer have a working database. The free project slot is now open for the rehearsal copy. The founder postponed the privacy page address and text approval; both stay on the launch list. No production change; nothing deployed.

## 1 January 2027 · Security, privacy, fonts, photos and wording

PR 308 is merged (`146b824`). Two branches, the second on top of the first. `fix/launch-security-privacy`: new passwords need 10 characters (existing shorter ones still sign in); `public/.htaccess` sends a content security policy and other security headers; each build writes `/release.json` with its commit; a privacy page at `/privacy`, linked from the menu, home, sign-up and guest account pages. `fix/faster-clearer-menus`: fonts come with the app instead of Google; dish, logo, cover and promotion photos are reduced to at most 1,600 pixels before upload; built files may stay in the browser cache; browser tabs are named; owners are told that guests see only the first two active promotions; counts read "1 item" or "2 items"; 3D files with KTX2 textures are refused, because the policy blocks their decoder. Checks: 1,042 app, 28 database and 48 script tests, type check, build and package audit; the finished build was opened with the same headers on a temporary local database, since deleted: guest order, 3D dish, photo and model upload, promotions, QR image and PDF, manager, operator with two-step sign-in, English and Urdu, 320 to 1,200 pixels. A 958 KB test photo became 216 KB. The promotion image rule from the previous entry was also confirmed in a browser. Not checked: the real Hostinger server, real phones, AI menu import (switched off), photos already uploaded (they keep their size), and any 3D file already on production with KTX2 textures. The privacy text is a draft without a contact address and needs founder approval. The headers are only for Hostinger, not the old Vercel address. Not pushed, merged or deployed; no database change; staging and production untouched.

## 1 January 2027 · Code cleanup, steps 1 and 2

PR 307 is merged (`a2a22a9`). Branch `feature/code-cleanup` carries out steps 1 and 2 of the [cleanup plan](docs/ai/CODE_CLEANUP_PLAN.md). Step 1 removes 14 source files the app never loaded (old promotions, branding and analytics screens, the retired stamp scanner), the functions, properties and imports only they used, their tests, and the `jsqr` package; the type check now rejects unused code. Step 2 gives Pakistan dates one helper, shows the assigned package's own 3D price in operator billing instead of a typed "Rs 3,000", drops an outside stock photo from the branding preview, and replaces 2,866 raw colour codes with named colours. Checks: 1,033 app, 28 database and 48 script tests, type check and build; 893 class combinations rendered with old and new styles in light, dark, themed pop-up and forced hover, focus and disabled states had the same colours; guest order, owner sections, operator billing and manager screens were opened on a temporary local database, since deleted. Also fixed: the promotion form called its image optional, but the database refuses a promotion without an image or linked dish, so the form now requires the image (covered by a source test; not reopened in a browser after the change). Committed for review; not merged or deployed; staging and production untouched.

## 1 January 2027 · Dry test and three fixes

PR 306 is merged (`ba91be4`). A full local dry test of guest, manager, owner and operator passed apart from three faults, now fixed on `feature/prelaunch-dry-test`: owner Sign Out opened an invalid address; a menu reload (after publishing 3D, or after a partly failed photo save) discarded unsaved edits in the open dish form; the operator page reset, losing half-filled billing forms, whenever its tab regained focus. The operator page now keeps its state only for the same person, sign-in and authenticator level; anything else rechecks access. Repeated component keys were also made unique. Checks: 1,082 app, 28 database and 48 script tests, type check, build, and each fix repeated in the browser on a temporary local database, since deleted. Not tested: real phones, real email, Hostinger. Nothing deployed; staging is still running and production was not touched.

## 31 December · Sample menu saved

Copied staging's sample menu into [docs/sample-menu](docs/sample-menu/menu.json): 13 dishes with English and Urdu text, prices, sizes, offers and photos. Test-only dishes, an old-brand cover and one wrong photo (Mint Lemonade) were left out. It is a reference copy; nothing loads it yet and production was not changed. Two photos carry a Wikimedia Commons credit (CC BY-SA 4.0); the founder confirmed the rest are ours to use.

## 31 December · Free plan and staging retired

Founder decision: stay on the free Supabase plan ([plan](docs/ai/LAUNCH_PLAN.md)). Read-only comparison: staging's structure matches `main` without its three newest updates, apart from the two known differences in the baseline notes; its AI import function matches the code; its three real 3D files are already on production. Nothing on staging needs copying. Production still lacks 66 updates, which come from `main`, not from staging. Nothing was paused, deployed or changed.

## 31 December · Domain, hosting and email decisions

PR 304 is merged (`3dfbeac`). Founder decisions: `daavaro.com`, Hostinger for hosting, domain and DNS (no Cloudflare), Resend for sign-in email, no more staging; the [launch plan](docs/ai/LAUNCH_PLAN.md) is updated. Branch `feature/daavaro-domain` adds `public/.htaccess` for Apache-style hosting and makes `daavaro.com` the default QR and share address. Read-only check: production already requires email confirmation. The hosting rule is not tested on the real host. Nothing deployed; no DNS, email, staging or production change.

## 31 December · Launch plan

Wrote the [launch plan](docs/ai/LAUNCH_PLAN.md) for one restaurant, in six gates. Read-only check the same day: staging lacks three updates, not two (`20261229120000` was also waiting); production lacks 66; the Supabase plan is Free, without automatic backups. No code, deployment, staging or production change.

## 31 December · Livelier guest, owner and manager screens

Source-only change on `feature/lively-interface` from `8477a9a`. Colours, layout and dependencies are unchanged; the motion is a small CSS set in `src/index.css`, short, self-ending, and off for people who ask their device for reduced motion and in print. Guests get a time-of-day greeting (English and Urdu), a lit hero, dishes that arrive in order, feedback on hearts, quantities and the cart, a menu outline while loading, a thank-you after sending an order and a Sent, Confirmed, Served tracker. Loyalty stamps land one by one. Owner pages, dialogs and charts, and new manager tickets, animate in; `animate-fade-in` and `animate-scale-up` were already used but never defined. 1,079 app tests, 48 script tests, lint and build passed. Checked in a local browser with demo data and faked replies, not with a database, a real phone or the full owner and manager pages. Dropdown lists were unreadable in dark mode on Windows; every list now sets its own background and text. Guest pop-ups (order preview, dish details, options, rewards, feedback) and their blurred backdrop now follow the chosen menu palette in dark and light mode. The category bar now changes a quarter of the way down the screen and reaches the last short categories, which never lit up before. No deployment or database change.

## 31 December · Launch fixes from the full application test

Source-only change on `fix/launch-items` from `608e242`. Owners can save Co-Branded 3D: migration `20261231130000_allow_co_branded_3d` adds the app's existing value `zaqoota_first` to the branding rule and keeps the three older values. Owners now read plain words, not database text, when they have no package, reach a package limit, publish before payment is confirmed, or show a dish that is on hold. Vite moves from 8.3.4 to 8.3.8 for a development-server security fix. No deployment, staging or production change; Co-Branded 3D starts to work on each server only after the migration is applied there. 1,076 app tests, 28 database tests, lint, build and script tests passed locally; the dependency audit reports nothing.

## 31 December · Waiter screens and wording hidden

Founder decision: no waiter role; the manager confirms orders and tells the kitchen. Source-only change on `feature/remove-waiter-parts`, on top of `fix/table-phone-protection`. Guests see "Call staff" and no longer rate a waiter. Managers and owners no longer see the Team screen, waiter assignment, dispatch, workload or shared-floor settings; guest request alert times moved to Settings. Owners invite managers only, and lose the waiter count and the setting that let waiters confirm payment. No database change: the role, its rules and old records stay. A waiter login that already exists still opens its own workspace until the owner removes it, and saving bill settings now turns waiter payment confirmation off. Waiter ratings collected earlier still show to the owner. Not deployed.

## 31 December · One guest phone per table

Founder decision: one phone orders for each table. Source-only change on `fix/table-phone-protection` from `fbac99e`. The first phone to send an order has the table until the visit closes; other phones can read the menu but cannot see or add to that visit, and are told why. Opening a cart no longer takes a place at the table, so many phones cannot lock guests out. An owner or manager can choose "Allow a new phone" when a phone is lost or a wrong person ordered; the visit and bill continue and the old phone cannot return. Staff orders do not take the guest's place. The same phone is recognised in a new tab for 12 hours after last use. Migration `20261231120000_one_phone_per_table` also removes the unused `open_table_order_session`. Any phone with the table link can still be the first at a free table, so staff confirm every order. Not applied to staging or production; not deployed.

Production was compared read-only the same day (structure and update history only, no customer data, no changes): 27 recorded updates, matching the repository at `20261113042317` apart from one extra storage bucket, `menu-assets`. The 64 updates that were pending on `main` applied cleanly to an in-memory copy of that structure. With this branch 65 are pending. This is not a hosted rehearsal.

## 29 December · Changed prices need the guest’s agreement

Source-only change on `fix/confirm-changed-prices`, on top of `fix/error-screens-and-time-limits`. When a dish price differs from what the guest saw, the whole order is undone and the cart shows the old and new price with "Send at the new price". Migration `20261229120000_confirm_changed_order_prices` keeps the reviewed order function unchanged as private `zaqoota_orders.place_table_order` and puts the check in `public.submit_table_order`. Older app versions and staff orders send no expected price and behave as before; the new app also works before the migration, without the check. Checking a lost order still finds it after a price change. Not applied to staging or production; not deployed.

## 29 December · Honest error screens and time limits

Source-only change on `fix/error-screens-and-time-limits` from `d175581`. Every Supabase request now has a time limit (menus and reads 10 s, saves and order sending 15 s, functions 20 s, menu import 3 min, uploads 10 min); a silent server shows the normal error and retry, and nothing is resent automatically. An owner whose restaurants cannot be read sees a retry screen, never the create form, and is no longer signed out when the sign-in service is unreachable. An order without a clear answer offers "Check my order", which reuses the same order key. A crash shows a reload screen. Crash reports go to Sentry only if `VITE_SENTRY_DSN` is set; they contain no address, table, account or order details. Not deployed; no database change.

## 29 December · Daavaro name, logo and favicon

Founder decision: the public name is Daavaro. Source-only change on `feature/daavaro-brand` from `5ccc1a4`. All visible FoodLantern and Zaqoota text in the app now says Daavaro, using the founder-supplied Y2H logo (light and dark) and Service Bowl favicon. Kept on purpose: database names and values such as `zaqoota_first`, server setting names, the live menu address used by printed QR codes, and a note that existing authenticator entries may still be listed as Zaqoota. One database message (`A staff-confirmed FoodLantern visit is required`) needs a later migration. Not deployed.

## 29 December · Staging structure recorded and restaurant isolation tests

Follows the CI and backup change on the same branch. With founder approval, staging was read through its catalog only (structure, access rules, update history; no restaurant, customer or login rows, no writes, production untouched). `supabase/baseline` now holds the original structure that no migration contained. An in-memory rebuild of that baseline plus the migrations matches staging on 82 tables, 253 functions, access rules, grants and indexes. `supabase/tests/tenant_isolation.local.mjs` checks all 82 tables, 140 callable functions, four file areas and live messages: no path was found for one restaurant to read or change another. Findings: (1) `20261129232646_staff_dispatch_profiles.sql` and four other migrations were edited after staging ran them, and nine need Windows line endings, so migrations alone cannot build a fresh database; (2) the `service_queue_changed` trigger is missing on staging, so staff screens rely on 15-second checks; (3) an old public `menu-assets` file area exists on staging outside the migrations; (4) within one restaurant, a `restaurant_members` user with the `staff` role can change restaurant settings, categories, tables and promotions directly, although only owners can change dishes. None of these is fixed here. Production has not been compared. See [baseline notes](supabase/baseline/README.md).

## 29 December · Database tests in CI and backup coverage

Source-only candidate on `a2dc28f`. Application checks gain a `database` job that runs all 24 self-contained database tests in in-memory PostgreSQL (`scripts/admin/cart-session-qa/run-all.mjs`); a failing, silent or missing test fails the job. The offers test, outdated since `1433c7b`, now expects the bundle item ids the function returns. Backup coverage adds `zaqoota_shared_floor`, `zaqoota_support` and `zaqoota_visit_billing`, which previously stopped a backup, and `foodlantern_category_placements`, which was previously omitted without an error. Unlisted `zaqoota_` or `foodlantern_` schemas now stop the backup, and a test compares the list with the migrations. No hosted database, backup, schedule or deployment was touched.

## 23 December · Premium customer loyalty stamp card

Source-only candidate on #294 (`55106c1f7bb9bc262929aa4b6eb6b0b4d7bce2e4`). Restaurant-first digital stamp card with actual earned slots, compact high-count layout, accessible progress and reward count, no earned state for unjoined guests or owner preview. Terms separated from the card; existing join/restore, award, payment, redemption and activity logic unchanged. 18 focused local tests and 11 mounted Chromium fixture cases passed; exact integration CI and separately authorized protected staging pending. See [loyalty card handoff](docs/ai/LOYALTY_STAMP_CARD_HANDOFF.md).

## 23 December · Owner printable QR language selection

Print designs now default to English only and optionally render English + Urdu independently on both card and foldable stand. Improved text prominence and language-specific file names; original QR destination, table label, approved Daavaro SVG, and physical dimensions are preserved. Eight local targeted tests and mounted Chromium downloads for all four combinations passed; six independently raster-decoded faces returned the same reserved, non-live Table 1 URL. Hosted/physical print acceptance pending. Source candidate rebased on #293; QR source unchanged by #293. See [QR language handoff](docs/ai/QR_PRINT_LANGUAGE_HANDOFF.md).

## 23 December · Explicit Analytics entitlements · Publish, Assign and owner access

Explicit immutable new publication and confirmed assignment receipts, no backfill or existing access change. Legacy/full retains previous reports; explicit None/Limited deny seven existing full endpoints; Limited receives allowlisted Overview. Actual Admin publication/assignment flows and Owner None/Limited/Full screens wired. Disposable exact-base PGlite, mounted Admin flows, all 17 full views/limited Print, downgrade guard and 18 parser/regression tests passed. Exact integration CI and separately approved protected staging still required. No activation, billing or hosted DB changes. See [backend handoff](docs/ai/ANALYTICS_RUNTIME_ENTITLEMENTS_HANDOFF.md).

## 23 December · Branded printable table QR designs

Owner print designs use the approved Daavaro Y2H SVG, restaurant-first bilingual cards and stands, sharply rendered quiet-zone QR, unchanged destination builder and actual physical PDF dimensions. Seven targeted tests and a local mounted Chromium download passed, including independent raster decode of all three QR faces. Rebased unchanged QR source on top of #291. Hosted/physical acceptance pending exact CI and protected staging approval. See [QR branding handoff](docs/ai/QR_PRINT_BRANDING_HANDOFF.md).

## 23 December · Owner Analytics report printing

Print now produces a branded, scoped report snapshot, not the dashboard page. Source-only change, all 17 synthetic mounted report print actions passed. Pending exact CI and protected staging approval. See [print handoff](docs/ai/OWNER_ANALYTICS_PRINT_HANDOFF.md).

## 23 December · Complete audit history and prototype report hierarchy

Candidate adds full all-time audit totals and server-paginated order event history, selected date option, action counts/filter and order/table references. Three focused tests, fixture and mounted UI passed; hosted changes pending. Founder follow-up removed redundant charts and metrics, restored descriptive labels and added 12 report-specific read-only detail tables with tested tenant guards. Both additive migrations and exact CI require protected staging approval. See [activity handoff](docs/ai/OWNER_ACTIVITY_HISTORY_HANDOFF.md).

## 23 December · Promotion and 3D visibility candidate

Candidate adds privacy-minimal daily visibility aggregates and independent interactive promotion/inline 3D reports. Existing tracking remains unchanged; no hosted or production mutations. Local focused tests and disposable SQL passed. See [engagement handoff](docs/ai/ENGAGEMENT_ANALYTICS_HANDOFF.md).

## 23 December · Owner Analytics prototype parity

Prototype parity correction after #287: order-number history with server paging and filters, interactive line/donut/hour charts across all 17 views, compact table counts, additional read-only recorded analytics metrics. Nine focused tests and isolated SQL/mounted UI passed; CI and protected staging pending. No production or data mutations. See [parity handoff](docs/ai/ANALYTICS_PROTOTYPE_PARITY_HANDOFF.md).

## 23 December · Owner Analytics V2

Owner Analytics V2 uses the existing dashboard sidebar and a compact six-section horizontal navigation with 17 report views, Karachi date selection and comparison, verified read-only aggregate data, visit and activity drilldowns and scoped CSV. Isolated PostgreSQL fixture tests passed for tenant/role guards, midnight boundary, bill/loyalty arithmetic, variant coverage; mounted synthetic UI tested every report. Promotion engagement and inline 3D tracking are not available, and package draft levels are not live entitlements. No active package, payment, data or production mutation. Full CI and protected staging verification pending. See [handoff](docs/ai/OWNER_ANALYTICS_V2_HANDOFF.md).

## 23 December · Analytics access proposal

Admin Package Drafts replaces the Analytics checkbox with None, Limited (Overview only) and Full (all tabs). Historical boolean levels remain unspecified; no existing package access changes. Preserve photo proposals, MFA, immutable published versions and prior RPC receipts. Twenty focused tests, disposable PGlite and synthetic real Admin component passed. Full CI and hosted verification pending. #285 was deployed to protected staging with photo selector confirmed; active photo enforcement remains deferred. See [handoff](docs/ai/PACKAGE_DRAFT_ANALYTICS_HANDOFF.md).

## 23 December · Versioned dish-photo proposal

Admin Package Drafts can propose one or three total images per dish, or leave the field unset, independently of AR limits. The exact candidate preserves existing published versions and access. Runtime upload enforcement is not implemented: interrupted and late uploads require durable reservation and abandonment fencing. See [handoff](docs/ai/DISH_PHOTO_DRAFT_HANDOFF.md). Eleven focused tests and disposable PostgreSQL and synthetic Admin form checks passed. No hosted changes or production approval.

## 23 December · Separate Offers and Promotions

Owner dashboard now has separate Offers (existing deal and meal bundle editor) and Promotions (existing public menu banners) sections. Existing offer permissions, diner rendering and price/order logic remain unchanged. Admin draft checklist has independent Offers and Promotions keys, with additive validation and untouched historical/published versions. No subscriptions, actual entitlements, billing or hosted data change. Exact code candidate `92b8ca971e175e6fea6dca6b30d07d62dc96cced`, 61 focused tests passed; owner synthetic navigation uses panel stubs; Admin controls and disposable PostgreSQL fixture verified. Signed-in staging and full CI pending. Production approval is not granted for this work.

## 20 December · Close all-cancelled visits

An owner or manager can close an open billing-enabled visit whose orders were all cancelled and for which no bill was issued. This records only visit closure and keeps cancellation and request history. It does not change paid or billing-off checkout, or award loyalty.

## 20 December · Diner cart batch receipt

Diner cart acknowledges that an order batch was sent until its live status appears. No checkout, payment, loyalty or database behavior changed.

## 20 December · Compact Admin attention panel

The Needs attention card now shows one count, clear issue badges, and compact tappable rows. The directory shortcut, queue order, check rules, loading/retry/empty states, and fuller list are retained. Browser fixture checks covered desktop light and phone-width dark, including keyboard expansion and navigation. No billing, access, database, or package changes.

## 20 December · Admin Overview and billing follow-up

The four top cards remain in place. The Restaurants card links to unassigned agreements; the Expired card is the only expired total shortcut. The middle shows priority responses, upcoming renewals and billing totals; secondary metrics and history are expandable. Published packages and package drafts stay unchanged. Billing suggests the next action, refreshes while visible and idle, and highlights renewal follow-up by Pakistan calendar day. The additive database migration protects a charge from being voided while a linked recorded receipt awaits verification, and serializes receipt entry and void processing on the same charge. No change to the calculation of a payable term or existing charges, receipts, billing status, access, or production. There is no unattended collection, suspension, receipt verification, or restaurant messaging.

## 20 December · Versioned Admin package feature checklists

The operator can select nine optional features, compare the checklist with its parent version, and review it in immutable draft history. The server validates selections and preserves existing idempotency and MFA. Existing published packages, restaurant agreements, billing, and application entitlements do not change. The isolated database test is runnable from scripts/admin/cart-session-qa. Protected staging requires exact CI and review of the additive migration; no production activity is part of this release.

## 19 December · Restore the staff service-request feed after stalled reads

A stalled service-request read now has an eight-second deadline. The staff workspace shows Reconnecting and labels retained requests as the last confirmed list, then retries automatically or on demand. A late response cannot update the active view. The ticket, checkout and reward feeds, server permissions, and alert deduplication are unchanged. Protected staging approval is required; no database changes. Current backup/restore work was deferred at the owner's direction and remains a live-rollout risk.

## 19 December · Complimentary dish rewards without a redemption QR

Candidate lets an owner select published dishes for redemption and a diner at a configured table spend earned stamps on one of those dishes. Kitchen staff see a complimentary ticket separate from payable orders. No food bill, payment record, tax, or extra stamp is created for the reward. Cancelling an unserved request returns its stamps once. Existing cards and earn history stay intact; owners must choose dishes before diners can redeem.

## 19 December · Automatic stamps for qualifying dine-in visits

Candidate links the first submitted diner order to the existing loyalty card saved in that browser. Once staff confirm a qualifying paid visit, FoodLantern awards at most one stamp without a QR scan. Existing reward redemption stays separate. Missing or ineligible cards, unpaid or old visits, and non-dine-in orders are not automatically awarded. Database and frontend rollout to staging require explicit approval.

## 19 December · Checkout recovery and receipt clarity

Candidate bounds stalled staff bill and stamp requests. After an uncertain write, staff inspect a fresh server status before retrying rather than assuming the action failed or automatically resending it. The diner’s confirmed payment and closed-visit messages no longer contradict each other. No POS, production, payment, loyalty, or permissions rules changed.

## 19 December · Follow-up guest and owner QA fixes

Candidate corrects standalone customer sign-in routing, retains the selected menu language on reload and sign-in return, translates checkout validation in Urdu, and applies the same owner dish search to primary and additional category listings. No database, role, billing or WhatsApp handoff change.

## 19 December · Four-role staging QA fixes

Candidate addresses 11 findings: Urdu Account and checkout, checkout-option recovery, cancellation reasons, owner dish filters and sharing, Service Monitor timeout, truthful staff alert freshness and headings, plus the two admin directory problems. Live Tickets is explicitly dine-in. No SQL, role, billing, loyalty or dispatch behavior changed.

## 18 December · Admin billing usability candidate

Package impact preview can be closed from either end. Billing now distinguishes first setup, legacy access, expiry and suspension, warns before recording against a past term, and retains read-only tabs when a snapshot is stale. The restaurant profile refresh no longer resets the active Billing tool. No entitlement, ledger, or authentication logic changed.

## 18 December · Staff action inbox and table workspace

Staff Alerts brings table-specific new orders and unresolved bills together with service requests. Table-wise opens a single focused workspace that keeps active tickets, checkout, and history together.

## 18 December · Guest cover and offer cards

Guest menu controls are off the cover; the palette is a compact icon. Meal bundles have consistent photo height and expandable inclusions.

## 17 December · Actual-size QR print PDFs

Branded QR PDFs match their physical formats: 90 × 112 mm table card and 94 × 257 mm unfolded stand. There is no A4 surround.

## 17 December · Keep QR Codes focused

QR Codes no longer links to table service. Basic QR tools and branded print designs remain; table operations stay in their dedicated workspace.

## 17 December · Print-ready table QR designs

QR Codes now has separate Print designs for a 90 × 112 mm table card and a foldable, two-faced A4 stand. Both use the restaurant name/logo and same stable table link; existing plain PNG is unchanged.

## 17 December · Pair category dish actions

Create dish and Add existing dish sit together in each category toolbar, with matching button styles. The picker still opens below the header.

## 17 December · Existing dishes in additional categories

Owners can add an existing dish to any additional menu category while its original ID, price, options and primary category stay unchanged. Remove from category only removes the placement.

## 17 December · Create versus add existing dishes

Owner Menu distinguishes Create dish from Add existing dish to Top Dishes. The latter opens the existing Recommendations picker for the selected restaurant and changes nothing until recommendations are saved.

## 17 December · Recent owner service activity

Service Monitor separates live work from recent activity. Last-24-hour completed dine-in orders, closed visits with orders, and table order details come from the same authorized queue; longer trends remain in Analytics.

## 17 December · Owner sidebar icons

Owner navigation now shows aligned icons for Service Monitor, WhatsApp ordering, AI Menu Import, and Recommendations. Existing labels and role gates remain.

## 17 December · Owner live counts and drilldowns

Owner Service Monitor shows clickable counts for open tables, tickets to confirm or serve, and waiter availability. Filters and individual tables show counts. Unavailable roster data is not presented as zero; live operations remain read-only here.

## 17 December · Diner cart scrolling

The diner cart uses one vertical scroll surface even when the Takeaway or Delivery form is long. Short landscape still scrolls the whole card so its controls remain reachable.

## 17 December · Contextual order types

Diner order type now uses a dropdown when there is a choice. Table QR allows dine-in and configured takeaway; no-table allows configured takeaway and delivery. The existing restaurant settings and order submission paths are unchanged.

## 17 December · Simpler diner checkout

Removed the always-visible price-check button from diner checkout. Opening the cart still reconciles the menu automatically; unverified prices block dine-in submission and retain a retry. WhatsApp review and server validation are unchanged.

## 17 December · Diner account refresh

The diner account uses the shared guest menu palette in light and dark, a clearer sign-in prompt, and responsive recent-order cards. Existing restaurant scope, email link and table-only reorder behavior are unchanged.

## 17 December · Separate kitchen stage timers

To confirm measures time from placement; To serve starts over from the recorded confirmation time and stops when marked served. History shows the final stage duration. Missing timestamps do not substitute placement time for serving. No order transitions, database, access or checkout behavior changed. Hosted signed-in verification remains open.

## 15 December · Responsive guest table actions

Table order and Request service sit by Search on handheld layouts; wide pointer desks get a sticky start-side rail. One set of controls keeps order and request state across resize. Table and service availability rules, scope, and data plumbing are unchanged.

## 15 December · Wider menu and owner workspaces

The diner menu and owner workspace use wider aligned layouts. Diner table tools stay inline rather than reserving a menu sidebar; browse mode has no table toolbar, and request availability still follows the existing check. Signed-in restaurant order history gains two columns when room permits. Owner Monitor and Analytics use actual panel width. Admin, staff, auth and backend behavior are unchanged.

## 15 December · Responsive table details

Staff Table-wise keeps compact cards and loads only the selected table into a wider details section. Active tickets, history, and checkout are direct sections; role checks, bill and loyalty behavior are unchanged.

## 15 December · In-dashboard owner service visibility

The owner-only Service Monitor prioritizes current tickets, bill alerts, and recent service requests and offers an in-page live floor and selected-table details. The separate Live Operations shortcut is optional; no permissions, actions, schemas, or historical analytics changed.

## 15 December · Compact kitchen cards and ticket timers

Table-wise uses compact expandable cards for the authorized tables. Tickets show elapsed time and text urgency without changing order or visit actions. Verify the protected candidate at phone and desktop widths and check missing timestamps and multiple tickets before any rollout.

## 15 December · Service Monitor and compact Table-wise view

Owner Service Monitor is a selected-restaurant read-only workspace. Staff Live Tickets remains the action workspace, with compact Table-wise rows and collapsed visit controls. Analytics stays historical.

## 15 December · Live Tickets and builder separation

Staff Live Tickets owns the ticket board and Table-wise visit, bill and history actions. Orders builds an order only. Every staff role can open alert preferences in Settings; restaurant administration stays owner-gated. No backend or permission changes.

## 15 December · Staff Overview ticket candidate

The existing Staff Overview has Ticket board and Table-wise views backed by one authorized order queue. The desktop workspace uses a sidebar. Takeaway and Delivery remain unavailable because this queue only supports dine-in. Owners’ separate dashboard, production and hosted data are outside this change.

## 10 December · candidate: clearer diner rewards and feedback

The diner menu gives Rewards and Leave feedback equally visible cards, with quick links on non-table menus and existing table shortcuts preserved. Rewards previews the real benefit or stamp progress; joining, recovery, and terms have distinct controls. Feedback has a clearer rating and submit flow. No permissions, payment or stamp eligibility change.

## 10 December · candidate: owner analytics workspace

A single 7/30-day UTC workspace organizes Overview, Menu, Orders, Service, Feedback and Loyalty. Owners can inspect actual recorded activity, order states and response samples, and sort qualified results. Report errors stay separate; missing data is not shown as zero. No new data collection, POS revenue, conversion or profit claims.

## 10 December · candidate: fair workload recommendations and recoverable guest bills

The supervisor suggests a waiter only from comparable, verified current data and asks for review if the latest roster changes who it would recommend. Manual assignment remains available. Diner bill lookups show a visible, read-only retry after the first failure and preserve the last confirmed bill. A retry never sends another bill request.

## 10 December · candidate: calmer diner menu and consistent staff operations

The customer phone menu gives categories more room with clearer scroll controls, a compact introduction and preserved table tools. Manager and owner Live Operations use the compact waiter order layout and attention cues without losing their existing team, table, checkout and owner settings controls.

## 10 December · candidate: stable table tools and paid-visit stamps only

Diners get stable Order and Request service controls, with separate Feedback and Rewards shortcuts when enabled. Completed requests are grouped. Staff no longer enter a receipt number or price to earn a stamp. Only an eligible paid visit can issue one stamp. Existing redemption, audited adjustments, tax settings, historical records and permissions are preserved.

## 10 December · candidate: waiter order alerts and visit close

The waiter’s Orders tab shows a red count of placed orders waiting for confirmation. Alerts has a separate shortcut using the same authorized queue; service-request totals stay unchanged. An available waiter can close a settled visit they currently cover when app billing is off. App billing, payment permissions, mismatch review and loyalty remain separate.

## 10 December · candidate: compact waiter order cards

Each waiter table remains one card. New and ready-to-serve orders stay individually actionable in compact rows; cancellation reasons and past orders open on demand. Individual order IDs, application permissions, and backend transitions are unchanged.

## 10 December · candidate: waiter mobile ordering

On phones, tapping a dish opens its options in a bottom sheet with quantity and Add to draft always within reach. Build order jumps past the queue. The desktop side panel stays in place, and Alerts remain visible on the mobile navigation. No schema, route, or permission changes.

## 10 December · candidate: verified private visit and waiter feedback

The closure shortcut opens the private form, QR table labels are retained, and an optional waiter rating is offered only when one recorded waiter served all served batches for a verified closed visit. Owner Feedback separates restaurant scores and per-waiter scores; Waiter Profile shows only the signed-in waiter's aggregate and editable display name. Alerts remain on the floor screen. Mixed service keeps general feedback. No restaurant is opted in by migration.

## 10 December · candidate: separate waiter work by next action

The waiter view gives distinct labels and colors to new work, active service, acknowledged orders, billing and manager review. A table with new and acknowledged batches stays visible under new orders only. Accepted handoffs show completion to the replacement waiter. No workload routing or capacity restriction is being enabled yet.

## 10 December · candidate: Shared floor waiter routing

Fixed tables remain the default. In Shared floor, an available waiter can claim uncovered orders or service from a minimal queue. Existing assigned tables stay intact. Break or shift end releases temporary coverage; an already accepted service request goes to the manager for handover. Waiter payment confirmation still requires its own permission, and a new claimant does not inherit the previous visit's bill or stamp.

## 10 December · candidate: visit bills, staff payment confirmation and one loyalty stamp

For opted-in restaurants, capture server-priced line snapshots and pin explicit owner tax settings per visit. Staff may issue a bill without a diner request, flag POS mismatches, and attest full payment recorded at the restaurant. Diner and staff see matching visit state; the official receipt and money stay in the POS. A paid eligible visit maps to at most one QR stamp on one card. The mobile scanner opens at full height with manual fallback. Existing restaurants are not enabled by migration.

## 9 December · scan one-time loyalty codes in Staff → Loyalty

Customers get a dark-green rewards card with a high-contrast stamp or reward QR, expiry countdown and manual copy fallback. The QR contains only the temporary action code. The staff scanner decodes on-device, fills the existing input and leaves Check code and confirmation separate. It does not access the recovery key or transmit camera frames.

## 9 December · clarify rewards after confirmed visit closure

A verified closed visit now links to the restaurant’s Loyalty Card if a published program is already loaded. Closing is not payment or a stamp award; the card explains the required staff verification of an eligible paid purchase. No new write, backend rule, data or billing change.

## 9 December · number advanced recommendation rules independently

Advanced rules now use their own visible numbering, so draft Top Dishes edits no longer renumber an unrelated rule. Editing and removal still address the original rule; billing, priorities, saving, and tenant data are untouched.

## 9 December · retain keyboard focus in owner Top Dishes

In the owner recommendations draft, focus stays on the moved dish when reordering reaches the first or last rank, and Show more places focus on the first newly revealed result. Ordering rules and save behavior are unchanged.

## 9 December · distinguish import availability from a connection failure

The PDF/photo entry point now reports a failed or stalled availability check with a Retry action and points to Structured menu import. A confirmed disabled result stays distinct. The retry checks only status; demo mode remains sample-only. No extraction, provider, authorization, or schema change.

## 9 December · recover uncertain PDF and photo menu saves

PDF and photo import now preserves the approved rows while the save outcome is unknown. After a stalled save, “Check the same import” keeps the exact original request. Definitive first-attempt rejections let owners correct the reviewed rows. Mock extraction still cannot import real dishes. No extraction-provider or database changes.

## 9 December · recover a stalled structured menu save

The owner’s structured JSON import now stops waiting after 25 seconds if a save is not acknowledged. Reviewed rows stay locked and “Check the same import” reuses the same request and approved rows. Leaving the view cancels the browser’s wait, not a server-side save. No new upload, backend or schema behavior; reload recovery and hosted import acceptance remain separate.

## 9 December · recover when a guest service request does not acknowledge

A guest can now recover from a stalled waiter-request acknowledgement without a new automatic send. The existing receipt check confirms arrival; if the request remains unconfirmed, the same request can be retried manually. Leaving a table ends the old wait without discarding its pending receipt.

## 9 December · bound guest service-status reads

A stalled receipt read could prevent all table-service statuses from refreshing. Status reads now use the existing table-connection deadline. A failed status keeps its last confirmed value and can recover on the next refresh; leaving the table ends the old status read. This is read-only and does not send another waiter request.

## 9 December · recover guest menu photos when connectivity returns

An open menu card could keep its placeholder indefinitely if the photo request failed while offline. The card now retries that same photo once after reconnecting. Unavailable or failing photos retain the fallback; offer price and selection are unchanged.

## 9 December · recognize closure when the diner first opens Table order after checkout

The staging Table 1 rehearsal confirmed order submission, service and manager closure. The guest tracker missed closure if it was first opened after checkout and the visit had already closed. This candidate keeps the acknowledged batch in the same tab and asks the existing status read to confirm it was served and the visit closed. The private feedback link still depends on restaurant availability.

## 8 December · do not create a new visit while replaying a closed-table receipt

A matching order retry returns the saved receipt before a new table visit can be created. Applied and verified on protected staging as migration `20261208111646_reuse_closed_table_order_receipt`; production is unchanged. Hosted role and phone acceptance remain separate.

## 8 December · guard workspace code outside guest startup

The protected staging startup manifest check covers dish details, Owner Dashboard and Admin Portal. It checks build chunk boundaries without claiming network or phone performance.

## 8 December · align dining closure and private feedback

The diner closure notice and feedback form now use the same restaurant-scoped availability check. Interrupted checks can recover on reconnect without a dead link. Fresh scans still do not display prior visit details; this change does not award stamps or verify payment.

## 8 December · catalog keyboard recovery and order value evidence

Catalog Review now keeps keyboard focus in results during pagination and retries. The admin In-app order value report matched disposable SQL data, including multiple currencies and excluded cancelled amounts; signed-in hosted acceptance remains open.

## 8 December · owner operations range reentry

The owner operations report waits for a fresh read when returning to a date range, and it keeps the selected drill-down.

## 8 December · owner operations retry and analytics rehearsal

Retrying the owner operations report keeps keyboard focus in the report. Menu activity, orders, service, feedback and loyalty were verified together with disposable data, not with a signed-in hosted session.

## 8 December · current checkout review and venue-scoped QR

Takeaway and delivery review only accepts the latest checkout details, prices and ordering settings. A new venue's QR starts at its general menu instead of keeping the previous venue's table.

## 8 December · distinguish backup identity from freshness

Backup health now requires the snapshot identity to match its current pointer and the configured project identity when present. Backup scheduling and off-site restore are not activated by this change.

## 8 December · diner table status and staff post-action recovery

Diners retain the last confirmed table status on an interrupted read. Staff order actions wait for a fresh post-action snapshot before controls re-enable, and last-known queue data cannot cross a role or restaurant change.

## 8 December · reconcile acknowledged orders when diners close the cart

A confirmed table-order batch removes only acknowledged quantities even if the cart is closed. Later draft additions remain, and leaving the table before receipt keeps the key for an exact retry.

## 8 December · admin listing reports retry focus

Admin listing reports keep the Retry control focused and inactive while retrying. When results load, focus returns to the inbox control only if Retry still held it.

## 8 December · assisted catalog retry and immediate diner acknowledgement

Assisted-order catalog failures now offer a retry instead of claiming there are no assigned tables. The diner sees the acknowledged batch immediately; a separate, bounded, scoped status read no longer hides the receipt or holds the send control indefinitely.

## 8 December · owner price clarity and operations read recovery

Clearing a dish size or add-on price leaves it blank so ordinary owner validation can stop an incomplete save; explicitly entering zero still makes the option free. Admin operations diagnostics preserve their last confirmed same-restaurant counts and label them on refresh failure; access failures clear the view.

## 8 December · staff floor freshness and guest bundle focus

Staff Tables no longer lets delayed reads reopen a closed table or show stale estimates from an earlier restaurant. A temporary interruption labels the last confirmed view. The diner’s meal-bundle action restores focus if applying it removes the focused button and focus has nowhere else to go.

## 8 December · report pagination recovery

If feedback has shrunk since an earlier page was shown, the owner report now checks the nearest available page under the same filters. In the admin listing report inbox, pagination keeps its keyboard focus and announces loading or retry without exposing the prior page as current.

## 8 December · loyalty activity refresh ownership

Refreshing a diner loyalty card successfully now replaces the activity feed. Slow earlier pages cannot alter the refreshed history or disable further pagination. If the card refresh fails, previously verified activity remains usable.

## 8 December · staff roster and admin status recovery

After an unconfirmed manual staff assignment, Team labels the last confirmed roster and pauses further assignment actions until a read-only refresh succeeds. The admin Guest Activity check announces completion without losing keyboard focus, and a missing connection gives a retry instead of endless loading.

## 8 December · table-service retry and applied catalog search

Table tools now offer a retry when the same venue/table availability read cannot be confirmed, including timeouts. Catalog Review identifies the search behind what is currently shown and distinguishes edits that have not been applied.

## 8 December · accessible owner chart labels

Owner analytics charts use a single text value for each accessible label. Date, metric, amount, zero values, and the data table remain unchanged.

## 8 December · keyboard focus through checkout and analytics

WhatsApp checkout keeps keyboard focus during menu review, moves focus to the preview only after a successful check when needed, and leaves retry usable after failure. Owner Analytics moves focus from the disappearing empty-report shortcut to the selected 30-day range. Neither changes reported numbers or sends a message.

## 8 December · structured import receipt recovery

A structured menu import that might have saved keeps the reviewed rows and exact request locked while the owner checks its receipt on the open page. An initial authoritative rejection remains editable. This does not persist dish contents across reloads or restaurant switches.

## 8 December · order value report recovery

Order value keeps the last verified report for the same date range during a failed refresh, labels its age, and clears it if operator access is denied. A different period cannot show those totals.

## 8 December · clean replay requires an explicit baseline

The tracked migration folder assumes an earlier app schema and bucket. Protected staging has a separately registered baseline; it must not be blindly prepended or replayed.

## 8 December · accessible owner promotion dialog

The owner promotion form follows the shared native dialog behavior. It has a readable name and labels, starts keyboard focus at the title, and restores focus when closed. The file input remains keyboard reachable.

## 8 December · intent-only report form and staging schema evidence

Listing report data entry now loads only when a signed-in diner opens it. The existing signed-out guidance, private reporting path, and 3D/AR launch are unchanged. Read-only staging migration reconciliation is recorded separately.

## 8 December · independent restaurant support checks

Restaurant support checks use independent, keyboard-native disclosure groups. Each panel loads only when opened, can be closed, and clears when the operator switches restaurants.

## 8 December · owner feedback filters and response details

Owners can filter the feedback inbox using the real rating counts and open submitted category ratings on each response. Filtered counts are labeled and are not shown as global zeros.

## 8 December · subscription wording and poster recovery

Operator billing separates first agreement, current-term limits, package version changes, renewals and payment verification. Menu cards preserve native lazy loading and original poster paths, with asynchronous decode and bounded failure retry.

## 8 December · review loyalty changes before saving

Owner loyalty settings now show an unsaved guest preview and require a review before saving changed rules. Unchanged settings are not submitted. An uncertain write asks to check current settings before any retry.

## 8 December · offline synthetic restore rehearsal

An optional isolated restore rehearsal verifies the existing backup container with generated database rows and media only. It adds no app dependencies or monitoring and does not prove production recovery.

## 8 December · read-only package impact preview

The operator can compare a restaurant’s current menu against defaults in a published package version. The comparison is read-only; it distinguishes backend gates, uncertain modules, and grace or suspension information.

## 8 December · defer dish-detail startup JavaScript

Dish details load only when needed. The native dialog remains available during the load, with a return control and recovery after a failure; direct dish and QR routing stay the same.

## 8 December · separate complimentary and paid water

Free water is an unpriced service request, distinct from paid bottled water routed through the normal catalog and checkout. Previously service-enabled restaurants keep complimentary water until explicitly changed. The owner chooses a published eligible item; no bottle or price is inferred.

## 8 December · operator package drafts and foreground alert tone

Package proposals are append-only operator-MFA drafts, separate from assignable published plans. Staff can test a foreground Web Audio tone separately from recurring alerts. Browser playback confirmation is not proof of physical sound.

## 8 December · inline 3D identity and readable imports

Existing owner opt-in now has a matching 3D preview and optional static credit on successful inline 3D. Import review separates unsavable demos from real files, validates result envelopes, and makes structured bilingual rows easier to check.

## 8 December · visit feedback and owner insights

A table visit observed in this browser can show a closed notice and a link to enabled private feedback, without treating it as a payment or awarding loyalty. Owner analytics add drill-downs for existing report data with visible sample and period labels.

## 8 December · clearer restaurant rewards entry

Restaurant rewards have a dedicated compact entry below dishes, with separate guest, earning and reward-ready labels. Guests see qualifying rules, not a made-up balance. No earning, redemption, account or payment logic changed.

## 8 December · offer imagery from the current menu

Offer cards reuse current dish photos. Bundles use at most three distinct available dish posters, fall back to explicit artwork or a neutral placeholder.

## 8 December · table workspace and curated Top Dishes

Managers can open an individual table without mixing in unrelated orders; status wording shows pending, in progress, completed, expired and cancelled explicitly. The owner’s Top Dishes selects existing available dishes, separates dish creation and only removes the association.

## 8 December · distinct checkout modes

Dine-in and off-premise checkout use one active mode; takeaway and delivery show structured WhatsApp details and no table send controls. WhatsApp handoff is not a sent or accepted order.

## 8 December · compact table tools and bilingual card interactions

Diners can open their table order from a compact button integrated with service tools. The status counts active batches without treating the estimate as paid. Favorites on list cards no longer overlap long Urdu titles; grid favorites and 3D badges use opposing logical sides.

## 8 December · listings without categories

Menus with published items whose category is explicitly null show them in a display-only Other items group. Dish IDs and order validation are unchanged. Missing and invalid category values still fail validation.

## 8 December · in-app order-value summary

The selected restaurant’s workspace can summarize 7 or 30 days of in-app order value by status and currency. Cancelled amounts are excluded. This is not paid sales, refunds, settlements, or POS revenue.

## 7 December · reversible listing holds

MFA-verified platform operators can hold one reported listing, with a reason and explicit confirmation. Holds disable new publication/order availability for that listing. Lifting a hold does not relist it. The private append-only ledger retains the operator, reason, linked report and action; the inbox shows up to five recent decisions per listing without account identifiers.

## 7 December · private listing reports

Signed-in diners may send a category-only listing report, with replay and per-account limits. A selected restaurant’s private operator inbox shows the listing name/description snapshot and reason, not reporter identity. Reporting never changes menu visibility and makes no legal determination.

## 7 December · read-only catalog review

Catalog Review can list available dishes on a selected restaurant’s published menu, including both languages, price, linked photo indicators, and approved AR linkage. It can search both languages, paginate and open a public listing. Drafts, unavailable/archived dishes, raw storage paths, and unrelated records are excluded.

## 7 December · restaurant attention queue

The read-only admin overview queue links flagged restaurants to their workspace and groups expired/expiring agreements, missing agreements, over-capacity plans, empty published menus and missing approved AR model links. View all restaurants clears search, filters and paging. Queue failures remain independent of the dashboard. No access or tenant records changed.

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

<!-- state-summary:start -->
- Verified state date: 2026-12-23T00:52:45.306Z
- Reviewed source baseline: 1a84c1ad7625fbf6f9c33ab00ebaf436dc58c2a3
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## 6 December · keep quantity when dish customization is canceled
- Opening required sizes and extras is a draft step, so dismissing the dialog preserves the count in the original dish. Straight additions and removing an existing selection keep their previous reset.

## 6 December · place customization above the open dish details
- Use the shared native dialog lifecycle so choosing options opens above the existing dish, retains keyboard focus, and returns to the original action on close.

## 6 December · preserve selected quantity through dish customization
- A quantity selected in dish details carries through required sizes and extras. The dialog shows the estimated total for that quantity and adds the exact count to the local preview.

## 6 December · show useful photo loading and retry feedback
- Dish details distinguish loading, temporarily unavailable photos, and a confirmed empty gallery. Retry keeps focus in the preview and does not affect the dish, order, or AR settings.

## 6 December · wait for the current table before using its menu
- Auto price checks and pending customer reorder wait for the selected table’s own completed menu. Timed refresh does not interrupt manual price review.

## 6 December · show QR loading until the current request resolves
- Show the loading state on a first link and when opening a different table scope. Only a settled request for the current link can display its menu or error.

## 6 December · reset owner menu search and filters between restaurants
- A different restaurant’s menu opens on all active dishes with a blank search. Staying in the same restaurant keeps the user’s working filters.

## 6 December · restart staff workspace state only on scope changes
- Restart the restaurant’s workspace panel when the restaurant or role changes. Reconnecting under the same membership keeps the selected panel.

## 6 December · keep the owner dashboard visible across restaurant roles
- If the next restaurant does not offer the selected management tab, use Overview without changing any permission. Keep regular views when available.

## 6 December · reset guest search between different restaurant menus
- A new restaurant opens without the prior menu’s search text. Opening a dish or moving to another table on the same restaurant keeps the current search.

## 6 December · reject incomplete base menu records before pricing
- Check basic menu rows, localized text, and option choice arrays before rendering or confirming prices. Invalid reads return a retryable service error; real empty and zero-priced items remain valid.

## 6 December · help diners correct a missing restaurant code
- An unrecognized code now leads back to QR or code entry, not the demo. Connection failures retry the same link; a missing dish returns to the same table’s menu.

## 6 December · ask diners to rescan an ambiguous table link
- Direct QR links and pasted menu links must identify at most one table. Identical aliases remain valid; different or repeated conflicting labels trigger a rescan instead of selecting a table.

## 6 December · keep the menu available if offers cannot be verified
- Base menu data is independent from offers response failures. Incomplete snapshots are not treated as verified prices; retry remains available without deleting customers’ drafts.

## 6 December · recover owner recommendation settings safely
- If the settings response is missing or invalid, do not show editable defaults. Offer a retry; if a save response is interrupted, keep the draft and report that the save is unconfirmed.

## 6 December · draft owner-reviewed suggestions from existing views
- Owners can request existing 30-day dish-view totals and draft an eligible featured fallback at lowest priority. No change to existing rules, guest ranking, or tracking happens automatically.

## 6 December · keep offer and suggestion option labels readable
- Native owner offer and suggestion dropdowns use a local theme palette and visible keyboard focus instead of forcing black option text in dark mode.

## 6 December · keep suggestions optional when plan details are incomplete
- Validate recommendation rules and item identifiers before the menu uses them. Incomplete suggestions remain retryable rather than being cached or interrupting the menu.

## 6 December · reconcile owner operations report statuses
- Validate the UTC calendar dates and reconcile each by-kind request state with the summary before showing the report.

## 6 December · count each staff alert once
- The alert badge counts an overdue pending request once, includes overdue accepted work, and excludes expired and completed rows.

## 6 December · distinguish browser permission from alert delivery
- Staff can distinguish allowed notifications, a failed alert creation, and browser acceptance that does not confirm device delivery.

## 6 December · recheck loyalty workspace on restaurant changes
- While a new restaurant's loyalty access is being checked, do not show the previous restaurant's operator. Distinguish a temporary network failure from a confirmed lack of access.

## 6 December · keep the staff order queue honest on interrupted updates
- Temporary read failures retain confirmed orders; explicit access denial clears the view. An interrupted confirm, serve, cancel or close response releases the saving state and refreshes the queue without automatically resending.

## 6 December · keep waiter name and shift status truthful on retries
- Do not display staff profile or shift changes as saved without the corresponding server confirmation. Retain name edits and the last confirmed availability during an interrupted response.

## 6 December · keep manager roster reads and updates reliable
- Ignore older roster results in the service queue. Failed roster reads keep confirmed settings, and manager transfers and timing updates unlock and report unconfirmed responses rather than success.

## 6 December · recover the staff restaurant list on reconnect
- A failed workspace read now offers Retry and also refreshes when the connection returns. Confirmed lists are kept during errors, and slow old replies cannot overwrite a newer one.

## 6 December · recover staff actions after connection loss
- If accept, complete, escalate or dispatch loses its response, tell staff the action is unconfirmed and refresh the queue. A slow management-settings read does not hold a confirmed dispatch or its queue refresh.

## 6 December · retain unconfirmed service attempts across a reload
- The current tab keeps its unfinished service request identifiers by restaurant, table and kind before the request starts, then retires an attempt only when confirmed or explicitly resolved.

## 6 December · return focus inside an underlying dialog
- When a nested dialog closes and its trigger no longer exists, focus the underlying dialog's intended first control unless focus has already returned safely.

## 6 December · center active categories within their own strip
- Position the current category using the rendered strip and chip coordinates so adjacent arrows or layout insets don't push it away from the center.

## 6 December · improve customer keyboard and reduced-motion controls
- Customer navigation, header actions and theme switching use more visible focus outlines in both themes. The category strip respects the browser's reduced-motion setting.

## 6 December · recover customer search and menu sharing
- Clearing the query restores keyboard focus to search. Sharing only reports a copy when confirmed, offers a selectable table link if copying is unavailable, and ignores delayed results from another route.

## 6 December · keep focus in customer menu categories
- Category arrows stay mounted at each scroll edge and become non-operable instead of removing keyboard focus. Controls do not consume space when all categories fit, and the active section is announced.

## 6 December · keep the latest structured menu preview
- Ignore a late response from an older chosen file when a newer file is selected or JSON is pasted into the form.

## 6 December · accept exact two-decimal structured menu prices
- Validate dish, variant and add-on prices with the same non-negative two-decimal PKR check, avoiding false rejection from binary floating-point multiplication.

## 6 December · confirm structured menu import before clearing approval
- Retry the same approved menu with its pending request ID. Show saved counts only after receiving a valid receipt, and scope the preview to the selected restaurant.

## 6 December · recover an unavailable shared dish link
- An unavailable dish within a valid menu now offers Back to menu rather than implying the restaurant menu disappeared or opening a demo. The existing navigation keeps the table.

## 6 December · recheck WhatsApp drafts when prices become unverified
- If a price refresh fails after the user reviewed a WhatsApp draft, hide its old link. A new successful review is required even if the draft text has not changed.

## 6 December · keep the cart through a pricing outage
- Do not remove saved bundles or replace saved prices on an unverified response. Mark the total unverified and wait for a successful price check before sending a dine-in order.

## 6 December · keep guest selection until receipt
- Guest checkout treats a response without a valid order receipt as unconfirmed, keeps the selection, and retries with the original attempt key. Confirmed/cancelled and unavailable/limited outcomes remain distinct.

## 6 December · Urdu names for dish suggestions
- Dish recommendations display a supplied Urdu dish name in Urdu mode and use the original name if there is no translation. Suggestion ranking, dish selection and checkout data are unchanged.

## 6 December · recover configured menu recommendations
- A temporary read failure no longer counts as a confirmed absence of a recommendation plan. Reopening the cart or dish can recover while normal QR browsing still skips this optional request.

## 6 December · paste a QR menu link
- Customer entry accepts a copied menu link for the current site and retains its table. It explains conflicting table values, malformed links, and links for another deployment without opening the wrong menu.

## 6 December · print only the current menu QR
- QR download and print stay disabled until the image matches the displayed menu link. A failed generation offers a retry rather than leaving a previous code downloadable.

## 6 December · owner menu stays with the selected restaurant
- Apply categories and dishes together for the current restaurant. Ignore a previous restaurant's slow response and keep editing tools hidden until the selected menu loads.

## 6 December · show confirmed order history states
- Separate loading, failure, and genuinely empty order history. Retry a failed request from the same account view, and show only the current restaurant's completed response.

## 6 December · keep dish instructions with the cart
- Rechecking current prices keeps per-dish preparation instructions. Bundle deals replace only plain lines; opted-for replacement never consumes an instructed row sharing the same dish key.

## 6 December · owner menu category controls
- Keep the category picker and menu list aligned if a selected category goes away or the owner switches restaurants. Make dish filters visible to keyboard and touch users in both themes.

## 6 December · owner dashboard keyboard controls
- Keep mobile scroll controls stable at the edge so focus is not lost; mark the active page and standardize focus styling and minimum target size.

## 6 December · customer reorder feedback
- If no past item fits the current menu, leave the cart unchanged and explain what happened. A partial reorder keeps valid items at current prices and reports skipped lines.

## 6 December · account favorites
- A signed-in favorite toggle used the device-only list instead of the displayed account list. The draft keeps guest and account favorites separate, uses the active account's confirmed state, and protects account switches.

## 6 December · keep operational analytics in the selected context
- A response arriving after an owner selected another restaurant or date range could display stale values. Reports render only for the active restaurant, range and retry attempt.

## 6 December · diner service recovery
- Isolate receipt polling failures so unaffected requests continue to update, recheck service availability on reconnect, and retry an unconfirmed send using its existing token within the open page.

## 6 December · staff request connection recovery
- Keep the last confirmed queue through network errors or invalid replies, retry automatically, and do not confuse a realtime subscription with a successful queue read. Clear prior rows on explicit loss of access.

## 6 December · staff response notifications
- A refresh could miss simultaneous requests and count a new urgent request twice. The candidate summarizes arrivals and urgency changes without changing delivery transport. The assignment protection is already verified on protected staging.

## 6 December · protect existing staff table assignments
- A workload recommendation could invoke a transfer after another manager had already assigned the table. The draft makes recommendations assign empty tables only and leaves deliberate transfers separate. No staging change.

## 6 December · combined staging candidate
- Combines the four reviewed fixes for idle dine-in sessions, staff single-choice editing, staff order confirmation/limits, and staff queue refresh ordering. Keep production unchanged. Verify the combined CI before applying the additive staging migration and publishing the protected client.

## 5 December · idle dine-in carts
- An abandoned cart could mark a table active without an order, including in the staff queue and assigned waiter workload. The draft adds a cart connection that validates an idle QR without starting a session and joins an existing order for a second diner. A separate filter hides legacy empty sessions without deleting them. Batch-based owner metrics were not affected. No staging changes.

## 6 December · staff option changes
- Staff could not change a selected portion without reopening the dish. The draft keeps other single-choice options selectable and lets staff clear an optional choice. Multi-choice limits and server validation are unchanged. Local synthetic checks passed; no staging or production deployment.

## 6 December · staff draft limits and confirmation
- A staff order could exceed the shared total limits with valid individual selections. The draft shows the limit before sending from either staff button and keeps uncertain submissions editable until a confirmed batch is returned. No SQL or deployment changes.

## 6 December · staff queue refresh ordering
- Scheduled, reconnect, and post-action refreshes could overlap. The draft prevents a slower older response from replacing a newer order view. The server and role checks remain unchanged; no deployment.

## 5 December · defer optional menu recommendations
- Plain QR-menu browsing does not need restaurant recommendations: their only render sites are the item dialog and cart. The candidate loads them at those points, only for the current validated menu, and preserves the existing fallback. No changes to prices or recommendation ranking. Compare request counts separately from timings.

## 5 December · guest dine-in limit feedback
- Candidate: show actionable limits for a large guest cart before sending. No cart truncation, server, billing, or production change. Fourteen focused tests passed locally; full CI and a protected-preview UI check are separate gates.
- The prior Urdu preview passed the desktop browser checks at 360 and 390 px. Native concurrent ordering and full encrypted restore passed in isolation; that is not physical-phone, live backup scheduling or pilot acceptance.

## 5 December · customer menu Urdu accessibility
- On protected staging, the 360- and 390-pixel menu had no page-wide overflow. Urdu customer content lacked scoped right-to-left and language metadata. The candidate corrects translated section and text direction without relabeling English fallbacks and controls. The candidate needs staged browser and physical mobile retests.

## 4 December · recovery coverage remediation
- Recovery code selected only the original four application schemas. Read-only staging inventory shows eight later app schemas were excluded by that allowlist, including authoritative order/service and loyalty data (25 tables). The candidate inventories reviewed schema names, includes them in the archive/metadata, and refuses unsupported or changing inventories. No hosted backup or restore was run.

## 4 December · status visibility follow-up
- Browser test proved read-only status does not start a new session, but showed the previous closed batch. The RPC can return closed history; the current-order view now checks session_status before rendering. Retest this distinction in staging without a new order.

## 4 December · hosted Table 2 acceptance
- Customer submitted one PKR 130 optioned dish on clean Table 2, waiter confirmed and served the batch, and manager closed the session. The database independently confirmed one served batch, no open Table 2 session, eight original Table 1 batches, and the hidden fixture. [Sanitized acceptance evidence](docs/ai/evidence/2026-12-04-staging-table-two-lifecycle.json).
- The result clears that staged sequential-role dining scenario, not physical devices, multi-device concurrency, qualifying loyalty, operator billing or production.

## 4 December · order-status continuity candidate
- Customer previously could read table progress only in a cart drawer whose floating trigger disappears after submission or refresh. Add an independent read-only status view that does not create a session. Do not promote while current hosted dining QA is using the prior exact preview.

## 4 December · customer draft isolation candidate
- Hosted confirmation: staging waiter, manager and owner sign-ins work sequentially; Table 2 QR opens correctly. No order was submitted because the original customer cart was shared by restaurant, showing the existing Table 1 preview on Table 2.
- Candidate separates dine-in cart storage by restaurant/table, keeps legacy restaurant drafts under the original keys, and retains a visible link to those drafts. No orders or database migrations.

## 4 December · program acceptance and draft safety checkpoint
- Safe staged preflight confirmed no sessions or batches for synthetic Table 2. No hosted order was submitted because current customer and staff tabs do not provide isolated role contexts. [Program checkpoints and exit criteria](docs/ai/REMEDIATION_PROGRAM.md).
- Candidate: keep nonempty staff drafts bound to the chosen table; reject additions over 20 without silently dropping units, validate persisted/repriced cart rows, explain malformed links, and measure static startup bytes in a private temporary build. CI and upcoming browser evidence remain distinct.

## 4 December · assisted-order browser follow-up
- The owner-side staged draft exposed a remaining component guard for disabled required groups and a two-row browser regression despite the canonical unit check. Validate every group in the shared helper, reset the option controls after Add, and test row merging without submitting any order.
- The temporary synthetic fixture was hidden after the previous QA pass. No production or database migration changes.

## 4 December · independent remediation candidate
- Code changes cover D01–D06, with official photos and full live acceptance still open. [Remediation and acceptance ledger](docs/ai/REMEDIATION_BACKLOG.md).
- Source branch starts from the exact staged audit baseline. No database migrations, production changes, payment/marketing actions, or unrelated local edits.

## 4 December · cart and staff order regressions
- The previous recovery changes are deployed to the protected staging preview. This follow-up validates required options on restored customer carts and combines equivalent staff order lines regardless of extras selection order.
- The initial application workflow passed 358 tests across 72 files and built successfully. The signed-in staging manager verified Overview, Orders and role navigation on the existing preview without changing any records. Confirm the follow-up build on staging before signed-in acceptance of the fixes.
- No production or database changes are part of this follow-up.

## 4 December · staging order recovery
- Approved staging-only scope: bound cart connection waits and add retry, recover damaged menu links, and preserve the open staff order queue. WhatsApp change corrects a test assertion only.
- Staging database queue migration was applied and verified; permissions are unchanged. Frontend build and preview deployment are pending. No production changes or merge.
- [Staging preflight evidence](docs/ai/evidence/2026-12-04-staging-order-recovery.json).


## Active work — commercial demo and PR #58
- Remote source of truth: PR #58 branch codex/commercial-demo is open, draft and unmerged. This update is based on prior head 61b4a8fee6c6aca5ae4f634e5954d69cd53e30ab; check the PR for the new exact head SHA.
- Protected staging preview: https://codex-commercial-demo.zaqoota-app.pages.dev. Staging Supabase project: xhmjsqpegnmexqasjuvr. No staging schema/data or Access configuration changed. Preview status after this source update is not checked.
- Local .model-artifacts/commercial-demo remains at stale commit 4690e44 with existing modifications and untracked files; it was left untouched. Use the remote branch as source before future source edits.

## Verified acceptance — 1 Dec 2026
- Fixed staging diagnostic used the existing authenticated Arsal Staging waiter and ordinary app client: own service queue read PASS; M3 cross-tenant queue read returned explicit 42501; assigned Table 1 catalog access PASS; unassigned Table 3 absent from allowed table list; Table 3 order RPC returned explicit 42501 before order validation/write. No service-role impersonation or test order write.
- One synthetic Table 1 Call waiter request was submitted, received by the foreground waiter queue, accepted and completed. The customer menu showed Waiting for staff → Completed. The pending customer button was disabled. No OS notification or sound receipt was observed; the UI advertises 15s active/60s background polling and warns suspended/locked delivery is not guaranteed.
- The old Edge tab retained the temporary QA page in memory. A fresh protected-preview tab opened the same path and rendered the normal public landing page; the temporary tab was closed and Edge returned to /staff. Current source has no diagnostic route.
- Customer menu displayed Demo Rewards (0 stamps, 5 required, no activity; reward code unavailable). No paid or settled purchase was invented.
- Previously accepted owner navigation/analytics, central order pricing and customer sign-in-display results remain as recorded in the tracker/PR; they were not repeated.

## Code review and open acceptance
- Customer-account source/migration reviewed: favorites are RLS-scoped to the authenticated user and restaurant; history filters by user and restaurant; reorder rebuilds from current menu/offer data and normal server repricing. Current in-app customer context was signed out, so favorites persistence/sync, private history, reorder, customer isolation and customer-only sign-out remain untested live.
- Loyalty duplicate-code safeguard migration and prior SQL-contract results remain. Live award, duplicate receipt, redemption and reward-history acceptance require a legitimate qualifying settled purchase; none was fabricated.
- Manager escalation/dispatch was previously hosted-verified. Added a manager-triggered one-click assignment recommendation for an unassigned table, ranking available waiters by active sessions + open tasks, then assigned-table count. Five focused tests and TypeScript passed; hosted acceptance remains open. This is assisted assignment, not continuous or atomic fairness.
- Admin portal review confirms operator MFA, restaurant search/status filters, package/capacity assignment, expiry/renewal, charge/receipt history, payment verification, suspend/restore and audit actions. No create-restaurant control appears in the reviewed operator UI; onboarding is separate. Per-feature entitlements for all eight groups were not evidenced. No live operator session or billing change.
- Performance sample (3 Dec): hosted /owner inventory had 9 scripts, 2 stylesheets, one Supabase token resource, and no observed image/font/video assets. Source still defers model-viewer. One-hour staging edge logs counted 29 service_queue, 14 get_staff_order_queue and 7 service_manager_settings calls project-wide. Response byte metadata was incomplete and browser timing was unavailable, so no total egress or mobile-speed claim is made. No poll change was justified. Genuine food photography and physical-device acceptance remain open.
- Mausbot/Lens proposal: keep the current Access-protected preview and synthetic staging data; give each reviewer a named, preview-only Access identity and separate app role/session. A public demo needs a distinct isolated database/access policy; confirm recurring database or bandwidth cost before creation.

## Guardrails
No production deployment, staging schema change, hosting or Access policy change, merge, payment, paid AI, real WhatsApp send, backup, Hostinger, DNS or R2 operation occurred. One synthetic staging service request was created and completed. The documentation-only branch update was not manually deployed; automatic preview build status was not checked.

