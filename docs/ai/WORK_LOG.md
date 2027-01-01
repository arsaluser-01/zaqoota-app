# Work log

## 1 January 2027 · Production trial passed

With founder approval, the [release command](PRODUCTION_UPDATE.md) ran in trial mode on production from commit `9508a4f`. All 66 updates applied to the real database and Supabase's own services, the final structure matched the tested one, the counts of restaurants, dishes and files were unchanged, and everything was then undone. A separate read-only check afterwards found production as before: 27 recorded updates, no new areas, 3 restaurants and 8 dishes. The founder typed the password; it was not shared or stored. The updates are not applied. The website, server functions, sign-in and phone tests are not covered by the trial.

## 1 January 2027 · Release command ready

Added [one command](PRODUCTION_UPDATE.md) that applies the 66 waiting updates to production as a single change, all or none, and a trial mode that does the same work and then undoes it. It refuses an unexpected starting structure or history, and checks the final structure and the number of restaurants, dishes and files before saving. Tested on a throwaway PostgreSQL 17.5 with a login that has no admin rights: trial, release, repeat (refused) and a connection cut halfway (nothing changed). That test also found that the Windows database program drops line endings some updates need, so each step now travels encoded; all 66 were recorded exactly. A new database test covers failure, lost data and unexpected structure. Not run against production; the pooler connection and Supabase's own services are untested until the trial. No production change.

## 1 January 2027 · Updates practised, no backup

Founder decided to update the existing production project rather than start a new one, and to take no backup first because nothing there is worth keeping. Read-only check: production's structure matches the code up to its last applied update, apart from the old `menu-assets` file area. All 66 waiting updates then applied in order to a local copy starting from production's exact functions, with similar made-up data, and ended in the tested structure with the restaurants, dishes, models and promotions intact. The run fails partway if the line endings are wrong, so the release needs a command that keeps them. Production also allows the live-message access rules that staging never ran. Limits: Supabase's own services were simplified and production's real rows were not used. Without a backup, a failed release can only be fixed forward. Phone tests move to production after the release, before any restaurant opens ([plan](LAUNCH_PLAN.md)). No production change.

## 1 January 2027 · Production backup prepared

Founder approved preparing, not running, the production backup. Read-only check of production: 15 MB database, 52 files (326 MB) in five areas including `menu-assets`, no unknown app areas, custom roles or stored vault secrets, so the existing tool covers it. Added `capture-verified`, which takes an encrypted backup and then opens it again, a PowerShell script that asks for secrets hidden and keeps backup and key outside the project, support for Supabase's newer secret keys, and [the steps](PRODUCTION_BACKUP.md). Tested on Windows with PostgreSQL 17 against a throwaway local database and file server: two backups, a restore with identical data, no write requests, unreadable without the key, and clean failure. The script was not run against production, so the pooler connection and real keys are untested. Supabase also says it will retire the older `anon` and `service_role` keys in early 2027; check which kind the app uses before release. No production change.

## 1 January 2027 · Staging paused

PR 309 is merged (`11a189f`). With founder approval, the Supabase project `zaqoota-staging` was paused, not deleted, and read back as inactive; production read back healthy. Supabase keeps a paused free project restorable for one year, so until about 1 January 2028. Old staging preview addresses no longer have a working database. The free project slot is now open for the rehearsal copy. The founder postponed the privacy page address and text approval; both stay on the launch list. No production change; nothing deployed.

## 1 January 2027 · Security, privacy, fonts, photos and wording

PR 308 is merged (`146b824`). Two branches, the second on top of the first. `fix/launch-security-privacy`: new passwords need 10 characters (existing shorter ones still sign in); `public/.htaccess` sends a content security policy and other security headers; each build writes `/release.json` with its commit; a privacy page at `/privacy`, linked from the menu, home, sign-up and guest account pages. `fix/faster-clearer-menus`: fonts come with the app instead of Google; dish, logo, cover and promotion photos are reduced to at most 1,600 pixels before upload; built files may stay in the browser cache; browser tabs are named; owners are told that guests see only the first two active promotions; counts read "1 item" or "2 items"; 3D files with KTX2 textures are refused, because the policy blocks their decoder. Checks: 1,042 app, 28 database and 48 script tests, type check, build and package audit; the finished build was opened with the same headers on a temporary local database, since deleted: guest order, 3D dish, photo and model upload, promotions, QR image and PDF, manager, operator with two-step sign-in, English and Urdu, 320 to 1,200 pixels. A 958 KB test photo became 216 KB. The promotion image rule from the previous entry was also confirmed in a browser. Not checked: the real Hostinger server, real phones, AI menu import (switched off), photos already uploaded (they keep their size), and any 3D file already on production with KTX2 textures. The privacy text is a draft without a contact address and needs founder approval. The headers are only for Hostinger, not the old Vercel address. Not pushed, merged or deployed; no database change; staging and production untouched.

## 1 January 2027 · Code cleanup, steps 1 and 2

PR 307 is merged (`a2a22a9`). Branch `feature/code-cleanup` carries out steps 1 and 2 of the [cleanup plan](CODE_CLEANUP_PLAN.md). Step 1 removes 14 source files the app never loaded (old promotions, branding and analytics screens, the retired stamp scanner), the functions, properties and imports only they used, their tests, and the `jsqr` package; the type check now rejects unused code. Step 2 gives Pakistan dates one helper, shows the assigned package's own 3D price in operator billing instead of a typed "Rs 3,000", drops an outside stock photo from the branding preview, and replaces 2,866 raw colour codes with named colours. Checks: 1,033 app, 28 database and 48 script tests, type check and build; 893 class combinations rendered with old and new styles in light, dark, themed pop-up and forced hover, focus and disabled states had the same colours; guest order, owner sections, operator billing and manager screens were opened on a temporary local database, since deleted. Also fixed: the promotion form called its image optional, but the database refuses a promotion without an image or linked dish, so the form now requires the image (covered by a source test; not reopened in a browser after the change). Committed for review; not merged or deployed; staging and production untouched.

## 1 January 2027 · Dry test and three fixes

PR 306 is merged (`ba91be4`). A full local dry test of guest, manager, owner and operator passed apart from three faults, now fixed on `feature/prelaunch-dry-test`: owner Sign Out opened an invalid address; a menu reload (after publishing 3D, or after a partly failed photo save) discarded unsaved edits in the open dish form; the operator page reset, losing half-filled billing forms, whenever its tab regained focus. The operator page now keeps its state only for the same person, sign-in and authenticator level; anything else rechecks access. Repeated component keys were also made unique. Checks: 1,082 app, 28 database and 48 script tests, type check, build, and each fix repeated in the browser on a temporary local database, since deleted. Not tested: real phones, real email, Hostinger. Nothing deployed; staging is still running and production was not touched.

## 31 December · Sample menu saved

Copied staging's sample menu into [docs/sample-menu](../sample-menu/menu.json): 13 dishes with English and Urdu text, prices, sizes, offers and photos. Test-only dishes, an old-brand cover and one wrong photo (Mint Lemonade) were left out. It is a reference copy; nothing loads it yet and production was not changed. Two photos carry a Wikimedia Commons credit (CC BY-SA 4.0); the founder confirmed the rest are ours to use.

## 31 December · Free plan and staging retired

Founder decision: stay on the free Supabase plan ([plan](LAUNCH_PLAN.md)). Read-only comparison: staging's structure matches `main` without its three newest updates, apart from the two known differences in the baseline notes; its AI import function matches the code; its three real 3D files are already on production. Nothing on staging needs copying. Production still lacks 66 updates, which come from `main`, not from staging. Nothing was paused, deployed or changed.

## 31 December · Domain, hosting and email decisions

PR 304 is merged (`3dfbeac`). Founder decisions: `daavaro.com`, Hostinger for hosting, domain and DNS (no Cloudflare), Resend for sign-in email, no more staging; the [launch plan](LAUNCH_PLAN.md) is updated. Branch `feature/daavaro-domain` adds `public/.htaccess` for Apache-style hosting and makes `daavaro.com` the default QR and share address. Read-only check: production already requires email confirmation. The hosting rule is not tested on the real host. Nothing deployed; no DNS, email, staging or production change.

## 31 December · Launch plan

Wrote the [launch plan](LAUNCH_PLAN.md) for one restaurant, in six gates. Read-only check the same day: staging lacks three updates, not two (`20261229120000` was also waiting); production lacks 66; the Supabase plan is Free, without automatic backups. No code, deployment, staging or production change.

## 31 December · Livelier guest, owner and manager screens

Source-only change on `feature/lively-interface` from `8477a9a`. Colours, layout and dependencies are unchanged; the motion is a small CSS set in `src/index.css`, short, self-ending, and off for people who ask their device for reduced motion and in print. Guests get a time-of-day greeting (English and Urdu), a lit hero, dishes that arrive in order, feedback on hearts, quantities and the cart, a menu outline while loading, a thank-you after sending an order and a Sent, Confirmed, Served tracker. Loyalty stamps land one by one. Owner pages, dialogs and charts, and new manager tickets, animate in; `animate-fade-in` and `animate-scale-up` were already used but never defined. 1,079 app tests, 48 script tests, lint and build passed. Checked in a local browser with demo data and faked replies, not with a database, a real phone or the full owner and manager pages. Dropdown lists were unreadable in dark mode on Windows (pale text on white); every list now sets its own background and text. Guest pop-ups (order preview, dish details, options, rewards, feedback) and their blurred backdrop now follow the chosen menu palette in dark and light mode. The category bar now changes a quarter of the way down the screen and reaches the last short categories, which never lit up before. No deployment or database change.

## 31 December · Launch fixes from the full application test

Source-only change on `fix/launch-items` from `608e242`. Owners can save Co-Branded 3D: migration `20261231130000_allow_co_branded_3d` adds the app's existing value `zaqoota_first` to the branding rule and keeps the three older values. Owners now read plain words, not database text, when they have no package, reach a package limit, publish before payment is confirmed, or show a dish that is on hold. Vite moves from 8.3.4 to 8.3.8 for a development-server security fix. No deployment, staging or production change; Co-Branded 3D starts to work on each server only after the migration is applied there. 1,076 app tests, 28 database tests, lint, build and script tests passed locally; the dependency audit reports nothing.

## 31 December · Waiter screens and wording hidden

Founder decision: no waiter role; the manager confirms orders and tells the kitchen. Source-only change on `feature/remove-waiter-parts`, on top of `fix/table-phone-protection`. Guests see "Call staff" and no longer rate a waiter. Managers and owners no longer see the Team screen, waiter assignment, dispatch, workload or shared-floor settings; guest request alert times moved to Settings. Owners invite managers only, and lose the waiter count and the setting that let waiters confirm payment. No database change: the role, its rules and old records stay. A waiter login that already exists still opens its own workspace until the owner removes it, and saving bill settings now turns waiter payment confirmation off. Waiter ratings collected earlier still show to the owner. Not deployed. Checks: 1,075 app tests, 27 database tests, type check, build, and a local browser run as guest (English and Urdu), manager and owner. The operator screens and the existing waiter workspace were not opened in the browser.

## 31 December · One guest phone per table

Founder decision: one phone orders for each table. Source-only change on `fix/table-phone-protection` from `fbac99e`. The first phone to send an order has the table until the visit closes; other phones can read the menu but cannot see or add to that visit, and are told why. Opening a cart no longer takes a place at the table, so many phones cannot lock guests out. An owner or manager can choose "Allow a new phone" when a phone is lost or a wrong person ordered; the visit and bill continue and the old phone cannot return. Staff orders do not take the guest's place. The same phone is recognised in a new tab for 12 hours after last use. Migration `20261231120000_one_phone_per_table` also removes the unused `open_table_order_session`. Any phone with the table link can still be the first at a free table, so staff confirm every order. Not applied to staging or production; not deployed. Checks: new database test (failed before the change), all 27 database tests, app tests, type check, build, and a local browser run with two phones and a manager.

Production was compared read-only the same day (structure and update history only, no customer data, no changes): 27 recorded updates, matching the repository at `20261113042317` apart from one extra storage bucket, `menu-assets`. The 64 updates that were pending on `main` applied cleanly to an in-memory copy of that structure. With this branch 65 are pending. This is not a hosted rehearsal.

## 29 December · Changed prices need the guest’s agreement

Source-only change on `fix/confirm-changed-prices`, on top of `fix/error-screens-and-time-limits`. When a dish price differs from what the guest saw, the whole order is undone and the cart shows the old and new price with "Send at the new price". Migration `20261229120000_confirm_changed_order_prices` keeps the reviewed order function unchanged as private `zaqoota_orders.place_table_order` and puts the check in `public.submit_table_order`. Older app versions and staff orders send no expected price and behave as before; the new app also works before the migration, without the check. Checking a lost order still finds it after a price change. Not applied to staging or production; not deployed. Checks: new database test on all four guest order paths, all database tests, app tests, type check, build, and a local browser run where the price changed twice before the guest agreed.

## 29 December · Honest error screens and time limits

Source-only change on `fix/error-screens-and-time-limits` from `d175581`. Every Supabase request now has a time limit (menus and reads 10 s, saves and order sending 15 s, functions 20 s, menu import 3 min, uploads 10 min); a silent server shows the normal error and retry, and nothing is resent automatically. An owner whose restaurants cannot be read sees a retry screen, never the create form, and is no longer signed out when the sign-in service is unreachable. An order without a clear answer offers "Check my order", which reuses the same order key. A crash shows a reload screen. Crash reports go to Sentry only if `VITE_SENTRY_DSN` is set; they contain no address, table, account or order details. Not deployed; no database change. Checks: type check, build, 191 test files / 1,084 app tests, and a local browser run with a silent menu, a lost order reply (one order saved), a failed connection, database and sign-in failures for an owner, a stuck owner save, and a forced crash.

## 29 December · Daavaro name, logo and favicon

Founder decision: the public name is Daavaro. Source-only change on `feature/daavaro-brand` from `5ccc1a4`. All visible FoodLantern and Zaqoota text in the app now says Daavaro, using the founder-supplied Y2H logo (light and dark) and Service Bowl favicon. Kept on purpose: database names and values such as `zaqoota_first`, server setting names, the live menu address used by printed QR codes, and a note that existing authenticator entries may still be listed as Zaqoota. One database message (`A staff-confirmed FoodLantern visit is required`) needs a later migration. Not deployed. Checks: type check, build, 1,071 app tests, and local screens in light and dark at phone and desktop size.

## 29 December · Staging structure recorded and restaurant isolation tests

Follows the CI and backup change on the same branch. With founder approval, staging was read through its catalog only (structure, access rules, update history; no restaurant, customer or login rows, no writes, production untouched). `supabase/baseline` now holds the original structure that no migration contained. An in-memory rebuild of that baseline plus the migrations matches staging on 82 tables, 253 functions, access rules, grants and indexes. `supabase/tests/tenant_isolation.local.mjs` checks all 82 tables, 140 callable functions, four file areas and live messages: no path was found for one restaurant to read or change another. Findings: (1) `20261129232646_staff_dispatch_profiles.sql` and four other migrations were edited after staging ran them, and nine need Windows line endings, so migrations alone cannot build a fresh database; (2) the `service_queue_changed` trigger is missing on staging, so staff screens rely on 15-second checks; (3) an old public `menu-assets` file area exists on staging outside the migrations; (4) within one restaurant, a `restaurant_members` user with the `staff` role can change restaurant settings, categories, tables and promotions directly, although only owners can change dishes. None of these is fixed here. Production has not been compared. See [baseline notes](../../supabase/baseline/README.md). Evidence: 25 of 25 database tests and 37 of 37 backup tool tests passed locally; the isolation test made 4,864 checks and failed as intended for each of eight deliberately planted holes in throwaway copies.

## 29 December · Database tests in CI and backup coverage

Source-only candidate on `a2dc28f`. Application checks gain a `database` job that runs all 24 self-contained database tests in in-memory PostgreSQL (`scripts/admin/cart-session-qa/run-all.mjs`); a failing, silent or missing test fails the job. The offers test, outdated since `1433c7b`, now expects the bundle item ids the function returns. Backup coverage adds `zaqoota_shared_floor`, `zaqoota_support` and `zaqoota_visit_billing`, which previously stopped a backup, and `foodlantern_category_placements`, which was previously omitted without an error. Unlisted `zaqoota_` or `foodlantern_` schemas now stop the backup, and a test compares the list with the migrations. Evidence: 24 of 24 database tests and all backup tool tests passed locally; removing an offers field, adding a silent test and removing a backup schema each failed as intended. No hosted database, backup, schedule or deployment was touched.

## 23 December · Premium customer loyalty stamp card

Source-only candidate on #294 (`55106c1f7bb9bc262929aa4b6eb6b0b4d7bce2e4`). Restaurant-first digital stamp card with actual earned slots, compact high-count layout, accessible progress and reward count, no earned state for unjoined guests or owner preview. Terms separated from the card; existing join/restore, award, payment, redemption and activity logic unchanged. 18 focused local tests and 11 mounted Chromium fixture cases passed; exact integration CI and separately authorized protected staging pending. See [loyalty card handoff](LOYALTY_STAMP_CARD_HANDOFF.md).

## 23 December · QR print language selector

Candidate rebased on #293: English default and bilingual option, visible selection, language-specific exports and larger text. Eight targeted tests passed, mounted OwnerQrSection Chromium downloaded four PDFs sized 90 × 112 and 94 × 257 mm, separately decoded six QR faces to the same example.invalid synthetic Table 1 URL. No hosted data, deployment, or production changes; physical proof and exact CI pending. See [QR language handoff](QR_PRINT_LANGUAGE_HANDOFF.md).

## 23 December · Explicit Analytics entitlements · Publish, Assign and owner access

Explicit immutable new publication and confirmed assignment receipts, no backfill or existing access change. Legacy/full retains previous reports; explicit None/Limited deny seven existing full endpoints; Limited receives allowlisted Overview. Actual Admin publication/assignment flows and Owner None/Limited/Full screens wired. Disposable exact-base PGlite, mounted Admin flows, all 17 full views/limited Print, downgrade guard and 18 parser/regression tests passed. Exact integration CI and separately approved protected staging still required. No activation, billing or hosted DB changes. See [backend handoff](ANALYTICS_RUNTIME_ENTITLEMENTS_HANDOFF.md).

## 23 December · Branded owner print designs

Updated restaurant-first bilingual QR print templates to use the exact approved Daavaro Y2H asset. Local 7/7 targeted tests passed. Mounted actual QR component, downloaded both PDFs, verified 90 × 112 mm card and 94 × 257 mm stand page sizes, and independently decoded rasterized card plus both stand faces to the exact synthetic menu and table URL. #291 changed no QR files; candidate based on latest staging 971e6ae57f053687259188ac3a312031a89ed86c. No changes to live environment or data; physical print proof and signed-in owner acceptance remain pending. See [QR branding handoff](QR_PRINT_BRANDING_HANDOFF.md).

## 23 December · Owner Analytics report printing

Prepared isolated report-only print document with restaurant, report title, date scope and displayed content. All 17 synthetic mounted report actions passed; hosted verification pending. No production or database changes. See [print handoff](OWNER_ANALYTICS_PRINT_HANDOFF.md).

## 23 December · Complete audit activity history

Implemented all-time activity scope, exact counts, stable timestamp/ID pagination, owner-only data, action filters and page CSV. Isolated SQL, parser and mounted UI passed; no hosted writes. Founder follow-up removed redundant charts and metrics, restored descriptive labels and added 12 report-specific read-only detail tables with tested tenant guards. Both additive migrations and exact CI require protected staging approval. See [activity handoff](OWNER_ACTIVITY_HISTORY_HANDOFF.md).

## 23 December · Engagement analytics candidate

Prepared privacy-minimal engagement writer and report, using existing traffic admission, quotas and idempotency. Foreground visibility and explicit ready 3D activation are measured. Local tests and isolated SQL pass. No hosted writes. See [engagement handoff](ENGAGEMENT_ANALYTICS_HANDOFF.md).

## 23 December · Owner Analytics prototype parity correction

Prototype parity correction after #287: order-number history with server paging and filters, interactive line/donut/hour charts across all 17 views, compact table counts, additional read-only recorded analytics metrics. Nine focused tests and isolated SQL/mounted UI passed; CI and protected staging pending. No production or data mutations. See [parity handoff](ANALYTICS_PROTOTYPE_PARITY_HANDOFF.md).

## 23 December · Owner Analytics V2

Founder authorized Analytics V2 implementation and protected staging deployment. Exact base e2af8095417ecb3dbe6c6c7167606da3821b3c62. New read-only owner/admin RPC uses explicit tenant joins, fixed search_path, bounded report and rows, previous period and current Karachi day. Anonymous, waiter and cross-tenant calls denied in PGlite. Real SQL result validated through 17 presentation views, formula-safe CSV and synthetic mounted React navigation. Real owner browser and CI remain pending. No package access changes. See [handoff](OWNER_ANALYTICS_V2_HANDOFF.md).

## 23 December · Analytics access proposal

From protected staging 626b15944f839428547a0dea8c03faf6909a7005, QA2 verified explicit None/Limited/Full, legacy state, history, comparison, restoration, lost receipt/retry, MFA and photo proposal preservation. Code candidate 990cc684b2eaedbbe100c367200b1fa1c6915b12; six exact patch blobs verified, twenty focused tests and disposable PGlite and synthetic Admin checks passed. #285 deployment 06f6c69b-59f3-407c-a156-72cfc25abab5 verified and signed-in Admin selector inspected; protected staging only. No plan activation, hosted migration for Analytics, or production changes.

## 23 December · Versioned dish-photo proposal

From protected staging a82161c6dab7947917797b760b5bb39f368fcfd1, QA2 verified Admin draft save/restore, invalid values, MFA, receipt retries and historical version preservation. Code candidate 11370e8957ecd7ecd21a8f416e307c4e2fc5582f; exact five blobs match the patch. The attempted enforcement design was withdrawn: rolled-back Storage authorization probes cannot serve as durable upload intents. No production, hosted storage or published plan mutations.

## 23 December · Separate owner Offers and Promotions

Based on `cad4221ad37bb1d186525e42a190019b0070b7a6`. QA 2 generated and verified a patch; the eight committed blob hashes matched the exact patch. Local tests (61) and disposable PostgreSQL verified independent selections, legacy retry and preserved draft history and published version; owner navigation used real navigation with panel stubs. Full hosted signed-in acceptance is not claimed. Candidate `92b8ca971e175e6fea6dca6b30d07d62dc96cced` in PR #284; no migration applied and no deployment.

## 20 December · Close all-cancelled visits

The hosted three-table rehearsal recovered the third order after a kitchen-tab outage. Paid simulation closed Tables 1 and 4 separately. Table 3's only order was cancelled, but Checkout could not issue a bill or clear the table. Add a guarded no-payment close action for supervisors. The RPC locks the visit, rejects any other order status or previously issued/recorded bill or payment, and preserves the close audit. Deployment and staging cleanup are separate.

## 20 December · Diner cart batch receipt

The Table 1 staging rehearsal showed Served beside an obsolete promise of confirmation. The send receipt is now neutral and hidden once the exact batch and visit are in the live list. Scope, cancellation, and connection-error handling stay separate. No new hosted order or deployment.

## 20 December · Compact Admin attention panel

Removed redundant instructions and moved the restaurant total beside the heading. Kept the first three entries visible with a clear disclosure and preserved all issue labels. Focused automated checks and desktop/light and 390px/dark synthetic browser navigation passed. Hosted staging acceptance is separate.

## 19 December · Staff service-request reconnect recovery

Baseline protected staging `9091ef34aa609240053573b7365cea9988d86457`. The staff service feed previously left its in-flight lock held indefinitely by a stalled read. Reused the existing abortable deadline, bounded concurrent wakes, and added visible stale/retry state with automatic foreground recovery. Polling/realtime, working scope, alerts, and access-denied behavior are preserved. Five focused tests and a 390px Chromium fixture of the actual Staff Alerts view passed (mock transport/browser notifications): stale label, timeout, retry, one alert, ignored late response, offline and access denial. No hosted acceptance, SQL, production or backup changes.

## 19 December · Replace redemption scans with complimentary dish requests

Started from protected staging `5b0d567be1df498373b2d1a8a5dba79ee465c543`. A separate queue keeps reward-only service out of bills and paid-order analytics. The menu route uses the restaurant and configured table context, not a redemption QR or payment link. A configured table URL is not proof of physical presence; staff confirm the diner is present before serving. Checkout, stamp earning, historical balances and production are unchanged. The exact candidate migration passed its disposable PostgreSQL fixture in PGlite; a first fixture attempt exposed an SQL expression-order dependency, so mutations and assertions now run as separate steps. Initial CI found the old owner scanner prop; the obsolete scanner mount was removed.

## 19 December · Remove waiter handling from earning loyalty stamps

Started from protected staging `46c087bc6fdfe3ef5ffc20cc24d859ac813d1958`. Arsal requested automatic earning without the waiter. Preserve POS attestation, existing terms, and staff-assisted reward redemption. Association derives from the first verified diner submission and an existing card scoped to that restaurant, never from a table number alone or from a typed receipt. The exact migration and eight-case disposable PostgreSQL fixture passed locally in PGlite; this is not a hosted migration or a full-schema replay. No database change has been deployed.

## 19 December · Staff checkout recovery follow-through

Started from protected staging `80a453108a0a649e21426c044538d2a2b9dd7e7f`. Isolated testing showed a stalled staff bill request left its UI busy, and the approved PKR 210 synthetic dine-in visit reproduced contradictory diner closure wording after successful payment attestation. Table 1 returned idle; Table 2, POS and production were untouched. Candidate changes are client-side only; no repeat payment is required in staging. Initial CI found a second rendering test tied to the contradictory copy; its replacement asserts closure without implying a reward.

## 19 December · Resolve four remaining staging QA findings

Follow-up from the four-role retest of 1ce1182575267a2ebd48bc4f59293a36e8360a9d: standalone account had no valid return, Urdu reset on reload and left checkout field errors in English, and cross-listed search used fewer fields than the primary category. Changes are app-side only. Test redirect routing without sending mail; keep guest, owner/staff and operator sessions separate. Production untouched.

## 19 December · Four-role staging QA follow-through

Started from protected staging fed326ac7e9255a63d55c751f00551075e8714e2. Fixed initial/failing order-alert reads and bounded stalled requests, kept retry in Alerts, used the stable owner menu address and scoped clipboard fallback, localized Account and checkout, surfaced cancelled-order reasons, and shared full directory reset. No staff permissions, guest QR routes, WhatsApp handoff semantics, migrations or payment behavior changed. Pre-fix signed-in Admin reproduced both directory issues. The candidate is not deployed pending exact CI and release verification.

## 18 December · Admin billing follow-through

Reproduced the long preview with no visible bottom close. Added clear disclosure controls, lifecycle guidance, stale-charge warnings, and read-only history navigation during a stale billing refresh. Retained the same server mutations, guards and payment rules. Exercised the actual admin React route with mocked admin RPCs; hosted sign-in and real finance actions were not part of the fixture.

## 18 December · Staff action inbox and table workspace

Replaced below-grid detail panels with one selected-table workspace. Alerts deep-link to their table. Queue scope, POS attestation, and existing checkout roles and writes are unchanged.

## 18 December · Guest cover and offer cards

Separated guest controls from the cover and revised offer cards in All and Offers. Bundle variants, quantities, prices and cart behavior are preserved.

## 17 December · Actual-size QR print PDFs

Removed A4 margins from branded QR exports and tested the PDF page dimensions and artwork placement. QR destinations and fold geometry are unchanged.

## 17 December · Keep QR Codes focused

Removed only the table-service navigation shortcut from the owner's QR section. QR generation, print formats, and table-service routes are unchanged.

## 17 December · Print-ready table QR designs

Added branded client-generated printable PDFs with cut and fold instructions. Browser fixtures downloaded both; A4 PDFs rasterized and both stand faces and card QR decoded to the exact table link.

## 17 December · Pair category dish actions

Moved the placement opener into the category toolbar beside Create dish and removed the redundant separator. Existing placement, save and remove behavior is untouched.

## 17 December · Existing dishes in additional categories

Added owner-only category placements and a public menu projection that reuses the publication gate. In-memory database checks covered add, duplicate retries, invalid roles, mismatched restaurants, original identity, remove, and linked category deletion.

## 17 December · Create versus add existing dishes

Renamed menu creation actions and added a scoped shortcut to the existing Top Dishes search. No duplicate dish creation, new database association, or permissions change.

## 17 December · Recent owner service activity

Added a recent activity log to the owner monitor using already-returned open and recently closed visits. Logged only recorded served/cancelled outcomes and kept completed work out of live counts. No backend, permissions, or payments changed.

## 17 December · Owner sidebar icons

Matched the four previously text-only owner entries to the shared sidebar icon alignment, also visible in the mobile navigation. No route or permission changes.

## 17 December · Owner live counts and drilldowns

Added owner monitor drilldowns, per-table activity totals, a manual refresh, and waiter presence from the existing scoped roster. No permissions, writes, or database changes.

## 17 December · Diner cart scrolling

The browser allowed both the native dialog wrapper and the cart content to scroll. The outer wrapper no longer scrolls; existing responsive inner scroll behavior is preserved. Reproduced the original and tested the fix at five viewport sizes with no real order.

## 17 December · Contextual order types

Replaced order type tiles with a native dropdown. Table and no-table entries cannot select each other's exclusive order types. Updated checkout channel coverage.

## 17 December · Simpler diner checkout

Simplified the diner checkout footer by removing its standalone price button. Retained automatic refresh and failure-only recovery without changing order submission.

## 17 December · Diner account refresh

Refreshed /account with the guest menu palette, narrower phone layout, account header, status and estimated total hierarchy. Local browser fixtures verified guest and signed-in states at phone, tablet and desktop widths. No real account email or restaurant orders were sent.

## 17 December · Kitchen stage timers

Fixed the shared ticket timer to start the serving stage at confirmation instead of order placement. Added regression tests for the transition, urgency thresholds, completion, and invalid timestamps. No data writes or permission changes.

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

Added Service Monitor to the owner navigation using existing authorized reads, with selected owner membership checked before and after each refresh. Identified the four-hour request window and possible partial count at 250 rows. Compacted Table-wise rows and kept order, bill, closure, history and service controls on existing entry points.

## 15 December 2026 · separate tickets from order entry

- Removed the duplicated Orders queue and moved the existing visit tools to Table-wise. Relocated alert preferences to Settings and kept order alerts on Live Tickets.
- Added ticket quantities, item totals and selected-state styling. Removed the staff palette picker.

## 15 December 2026 · staff ticket board and table view

- Added board lanes, permanent sections for each authorized table, independent FoodLantern palette selection and the desktop sidebar. Preserved the Orders tab and staff order entry.
- Added unit checks for scoped tickets and coverage for the shared queue transport and pending table state. No schema, payment, role or authorization changes.

## 10 December 2026 · make guest rewards and feedback easier to find

- Paired Rewards and Feedback before the footer, added availability-gated browse shortcuts, and preserved table and closure shortcuts. Component changes do not touch payments, loyalty eligibility or feedback attribution.
- Rewards highlights the configured reward and separates join, recovery and terms. Feedback offers a stable expanded label, five visible touch targets and a clear send button. Local Chromium fixtures passed at 320, 390, 430 and desktop widths in dark and light; hosted writes were not performed.

## 10 December 2026 · structure owner analytics around decisions

- Added distinct sections for demand and service, order distributions, feedback and rewards, with overview drill-downs, exact rankings, filter/sort and interpretable data coverage. Retained owner-scoped reports, independent retries and shared date controls; switching sections makes no network request.
- Retained UTC reporting and evidence boundaries for POS revenue, unique diners and attributed conversion. Exact browser fixture and source verification precede protected staging.

## 10 December 2026 · pause unreliable assignments and expose bill recovery

- Fixed the manager recommendation treating missing or invalid work as zero. Compared effective coverage with the fixed-source counts, validated identities and covered-table state, and declined to silently substitute a different recommended waiter after refresh.
- Fixed the first guest bill read disappearing on error. Added bounded read recovery, accessible retry and last confirmed bill preservation. No additional hosted orders, assignments, payments, or requests were made.

## 10 December 2026 · align supervisor operations and simplify the mobile menu

- Brought compact per-table order rows, actionable statuses, collapsed history, orders awareness and phone navigation to the manager and owner Live Operations. No changes to database permissions or payment rules.
- Audited the founder’s light/dark menu screenshots and reduced competing navigation and header chrome. Tested category scrolling, role surfaces and existing actions at phone and desktop widths in browser fixtures.

## 10 December 2026 · close manual stamp route and improve diner table tools

- Read-only staging review confirmed the reported stamps were not tied to paid visits. Closed the old server award path even with app billing off. Preserved paid checkout, single-stamp eligibility, rewards redemption and audit history.
- Kept the diner actions in stable slots with direct Feedback and Rewards actions, scoped private visit feedback, and compact request history. Staff are directed to a real paid visit rather than entered receipt data.

## 10 December 2026 · surface placed orders and delegate routine visit closure

- Kept one scoped order poller active across waiter tabs; highlighted unconfirmed orders without counting served history or service requests.
- Added an auditable visit-close action scoped to current coverage, terminal batches and no in-app bill. Browser fixtures passed at 320, 390 and 1024 px; disposable PostgreSQL checks covered scoped closure, loss of coverage, stale visit, payment gates and diner closure receipt.

## 10 December 2026 · simplify repeated orders on a waiter table

- Kept separate submissions and prep notes, sorted active work by action, reduced repeated controls, and kept completed/cancelled records in table history. Required a reason inside a deliberate cancellation disclosure.
- Isolated Chromium at 320, 390 and 1024 CSS px tested multiple orders for one table, exact-order confirm/serve and reason-gated cancel, and untouched neighbouring orders. Eight focused tests passed locally. No hosted records changed.

## 10 December 2026 · remove hidden mobile dish options

- Reproduced off-screen customization in the signed-in waiter browser at 320 and 390 CSS px; no order was made. Added the compact modal, quantity footer, order shortcut, and room around the fixed mobile navigation.
- Sixteen focused tests passed locally. Isolated Chromium exercised 320, 390, 430 and desktop 1024 CSS px. At the two narrowest widths the fixture verified table selection, customizable draft, submission, confirmation, service, waiter bill permission, alert handling, shift controls, profile and the scanner's manual fallback.

## 10 December 2026 · connect guest feedback to verified waiter and owner reports

- Added same-visit eligibility, reliable QR table labels, separate optional waiter rating, owner summaries, and each waiter’s private self summary in Profile beside name editing. Alerts remain on the main workspace. No attribution from mixed serving actors; optional Google reviews remain independent of score.
- Disposable database checks, focused UI checks and React-to-DB automation exercised the diner, owner and both waiter accounts. No venue setting, real feedback, order, billing or loyalty record was changed.

## 10 December 2026 · make waiter work states visible

- Color plus text separates new work, active service, acknowledged orders, checkout and manager review. Kept original backend status claims and manager layout; corrected the missing handheld completion action for an accepted request assigned to a replacement.
- Focused tests, contrast checks, and local 320px/390px Chromium QA passed. No deployment, activation, new order, or routing policy limits.

## 10 December 2026 · build optional Shared floor without replacing fixed schedules

- Introduced manager-selected shared routing, serialized one-waiter claims, minimal waiter discovery, preserved fixed tables, and separate service handover and paid-visit custody. Changing to Fixed is blocked while temporary coverage still has active work.
- 22 disposable PostgreSQL fixture checks, 3 connected React component checks, focused typecheck and two real PostgreSQL connection race checks passed locally. Hosted deployment, activation and signed-in acceptance remain separate. No hosted data changed.

## 10 December 2026 · wire the paid-visit loyalty candidate

- Added opt-in owner tax and waiter permissions, item price snapshots, request or issue bill, POS mismatch hold, explicit outside-app payment attestation and closure, and one stamp per paid eligible session. No manually supplied amount for adopted venues.
- Disposable SQL, connected React with generated migration and phone-sized Chromium scanner checks passed locally. Exact CI, signed-in staging and updated physical phone scan remain separate gates. No hosted changes made.

## 9 December 2026 · add a readable QR rewards card and staff scanner

- Keep long text behind manual entry and copy; the temporary stamp/reward code is the sole QR payload. Camera starts only on explicit Scan loyalty QR, stops on close, failure, backgrounding or scan, and does not upload frames or confirm actions. Existing receipt and single-use checks are unchanged.
- Frozen Bun install passed with one pinned decoder; local typecheck, 15 focused tests, real raster decode and mocked camera handoff, and disposable customer-to-staff earn/redeem passed. A physical device scan remains a separate acceptance gate. No hosted card, balance, payment, schema or production data changed.

## 9 December 2026 · make the loyalty path clear after closing

- Signed-in QA confirmed the actual waiter and owner lifecycle and restored the staging Table 1 assignment. Its original diner tab missed the notice but served an older JS entry than the current alias. This remains an inconclusive current-build hosted closure test, not a pass or a proven current-code regression.
- Verified closure now offers a loyalty-card shortcut only for the same restaurant’s enabled program. Staff verification copy applies to guests and cardholders. Seventeen UI and disposable dining tests plus the isolated database exercise passed: close creates no stamp, purchase minimum and staff award are enforced, replay and duplicates cannot add extra stamps, and redemption needs sufficient balance. No new hosted order, payment, stamp, reward or database change was made.

## 9 December 2026 · stabilize advanced recommendation rule labels

- Signed-in QA found that a temporary Top Dishes add/reorder/remove changed an unrelated advanced rule’s label because the label used the underlying mixed-array index. Advanced labels now use a visible ordinal while edits and removal retain the original index. No priority or persistence behavior changed.
- One mounted regression reproduced the staging symptom; fixture typecheck and seven scoped tests passed. No new hosted changes, saves, payment, data or production actions.

## 9 December 2026 · keep Top Dishes keyboard navigation in place

- Reproduced focus left on an unavailable move action and lost when the last “Show more dishes” control disappeared. Focus now follows the same dish or, during pagination, the first new result. The order and save semantics are unchanged.
- Both mounted regressions fail on baseline and pass on the candidate; fixture typecheck and ten focused tests passed. No hosted restaurant draft was saved and no production or database changes were made.

## 9 December 2026 · make failed menu import availability retryable

- A failed status request previously looked like a disabled feature, and a silent request could hang on “Checking availability”. The owner now gets a retryable unknown state distinct from confirmed disabled, demo and available states. A late response cannot affect another attempt or restaurant; keyboard focus stays on the status while it updates.
- Four mounted regressions failed on the baseline and passed on the candidate. Fixture typecheck and 25 focused checks passed. Tested with synthetic status and file data only; no hosted upload, extraction, menu write, permission or production change.

## 9 December 2026 · prevent uncertain PDF/photo imports from becoming new saves

- A lost save response previously left “Back to review” enabled; changing rows could create a new request before the first save was known. A stalled response could leave the screen waiting indefinitely. The candidate limits the wait, locks the reviewed selection while uncertain, and exposes a manual check using the exact id and payload. A definitive first rejection still permits editing; a rejected receipt check does not.
- Fixture typecheck and 19 focused tests passed, including two failures reproduced on the baseline. No hosted extraction, menu write, new upload, database change or production action was performed.

## 9 December 2026 · bound the structured-menu save wait

- Reproduced a stalled browser save that left the approved JSON review locked in “Saving”. The view now enters its existing receipt recovery after 25 seconds, without an automatic second send or any new request key. The user can check the same approved rows; late replies and an abandoned view cannot update the screen.
- Fixture typecheck and 13 focused checks passed, including the timed-out review, late receipt, safe retry, and restaurant switching. The disposable PostgreSQL replay returned the same receipt and kept one dish unavailable. No hosted menu was imported; there is no schema, payment, permission or production change.

## 9 December 2026 · bound the guest service acknowledgement

- Reproduced an indefinitely disabled Sending control when a waiter-request acknowledgement never returned. The candidate uses the existing transport deadline, checks the saved receipt and allows only a manual retry with the same request key when still unconfirmed.
- Tested successful receipt recovery with just one send attempt, manual retry with the exact original key, and tab navigation keeping a pending receipt scoped to its original table. The isolated service SQL confirmed a single stored waiter request on equivalent replay.
- Ten focused checks and fixture TypeScript passed. No new staging or production request, order, assignment, payment, or database change. Managed transport and physical-phone acceptance remain separate.

## 9 December 2026 · prevent stalled guest service receipts from freezing other statuses

- With two disposable table-service receipts visible, a single nonresponsive status read held the entire refresh indefinitely. The completed bill request remained shown as waiting, reconnect kept skipping the refresh, and no stage write was needed to reproduce it.
- Existing table deadline now bounds each read and cancels old scope on cleanup. The healthy receipt updates by the deadline, the stale receipt remains labeled as last known when refresh fails, and reconnect can recover. A late response cannot overwrite a recovered value or enter another table.
- Seven focused checks plus fixture TypeScript passed. Only status reads changed; no orders, staff requests, payment, settings, SQL policy or notification transport was changed or exercised.

## 9 December 2026 · recover menu and offer photos after reconnect

- Reproduced the stuck placeholder on the exact #205 guest offer component: offline image error preserved the readable title and price, but reconnect did not restore the same lazy image. No staging device or CDN failure was forced.
- Candidate retries once per mounted photo when an explicitly offline error is followed by reconnect. Kept existing timeout/cache, lazy loading and async decoding; a second failure remains a placeholder and the connectivity listener is cleaned up.
- 15 focused tests and fixture TypeScript passed, including the mounted menu, late/offline reconnect, listener cleanup, and no cart changes. Native phone and real network timing remain unverified.

## 9 December 2026 · receipt handoff to the guest order tracker

- One authorized protected-staging Table 1 test order was submitted, confirmed, served and closed; manager saw the single matching closed visit. The original guest tab first opened Table order after closure and saw the empty state. No additional order, payment, loyalty change or feedback submission was performed.
- The original component pair reproduced the empty result against disposable PostgreSQL. Passing the server-acknowledged batch to the tracker fixes the same sequence. The closure read must still match the visit and a served acknowledged batch. A new context with no receipt retained the empty state; the private feedback shortcut appeared only with feedback enabled in the rehearsal.
- 18 focused checks passed, including five disposable dining and retry cases; the rehearsal TypeScript check passed. The hosted fix is not yet verified. No schema, storage, grants, order writes or production deployment are part of this candidate.

## 8 December 2026 · protected staging dining receipt retry

- Exact normal dining journey passed in disposable PostgreSQL, including lost receipt, staff actions and manager closure. A late retry returned the original receipt but created an empty visit. The replacement returns the receipt before creating a visit while retaining the existing input, eligibility and duplicate handling. All four replacement cases passed locally.
- Rehearsed the exact migration and its rollback. The guard refused definition drift, rolled back on an unexpected postcondition, preserved function metadata and restored the prior definition on the disposable instance.
- With approval, applied only to protected staging. Registry returned `20261208111646_reuse_closed_table_order_receipt`; the installed definition matched the tested replacement, with the prior ownership, privileges and security settings intact. No existing records were edited or hosted order placed. Production was not changed. This repository copy records the exact applied SQL and provider version; do not reapply the migration to staging.

## 8 December · guard workspace code outside guest startup

The startup graph guard previously checked only DishDetails. Protected CI now also requires lazy owner and admin entry points outside the ordinary static graph, with positive, missing entry, alias and missing lazy trigger checks. The single-dish reproduction flag still works. No app, permissions, release thresholds or production changes.

## 8 December · align dining closure and private feedback

Mounted the real order-status and menu feedback components. Reproduced a dead link when only the footer availability call failed. Share one restaurant-scoped availability read, retry an interrupted check on reconnect/visibility and ignore stale responses. Focused tests cover observed closure, fresh contexts, disabled feedback and failure recovery. No hosted actions, schema or payment changes.

## 8 December · catalog keyboard recovery and order value evidence

Reproduced focus loss when Catalog Review removed its retry or page action. Move focus to retained results only if the activated action held it. Focus and metadata rendering checks passed. Joined disposable order-value SQL totals to the mounted panel; exact decimals, separate currencies, period, cancellation and retry checked. No hosted records, payments or migrations changed.

## 8 December · owner operations range reentry

Reproduced old operations totals reappearing during rapid 7-to-30-to-7 range changes. Isolate request state per mounted restaurant/range; keep the named retry region and selected drill-down. Two mounted cases on disposable report output and focused tests passed.

## 8 December · owner operations retry and analytics rehearsal

Mounted owner Analytics used responses from both exact reporting functions in disposable PostgreSQL. Confirmed the shared 7/30-day range, report-independent retry, aggregate semantics and an empty venue. Fixed focus loss on retry. No hosted data, schema, credentials or payment touched.

## 8 December · current checkout review and venue-scoped QR

Mounted checkout fixtures cover stale prices/recipient responses, and real software-decoded sample QR proves venue/table scope. Targeted TypeScript and repository checks passed. No external checkout was opened.

## 8 December · distinguish backup identity from freshness

Two authenticated identity mismatches failed baseline expectations; new controls and the complete isolated backup suite pass (36). No backup, credentials, remote verification, or configuration actions were taken.

## 8 December · diner table status and staff post-action recovery

Reproduced three diner status and six staff queue regressions. Seven diner and ten staff mounted cases now pass, with eight diner and four staff repository checks and targeted TypeScript. No hosted, order, authorization or production changes.

## 8 December · reconcile acknowledged orders when diners close the cart

One prior mounted failure, four baseline controls; 11 mounted and 42 focused regression cases now pass. Verified exact retry identity after navigation and preserved unconfirmed or unrelated cart contents. No real orders, data, access or production changes.

## 8 December · admin listing reports retry focus

Four reproduced focus failures and three baseline controls; all seven mounted cases now pass, including a retry that corrects an outdated page offset. Four repository checks and targeted TypeScript passed. No hosted access or moderation changes.

## 8 December · assisted catalog retry and immediate diner acknowledgement

Four mounted assisted-catalog and four mounted diner-cart cases passed against the actual components, with four repository regression checks and targeted TypeScript. Confirmed-empty, genuinely unconfirmed submit, and close/reopen on the same live table remain distinct. No actual ordering, staffing, data, permissions, or production activity.

## 8 December · owner price clarity and operations read recovery

Exact prior tests reproduced two owner price clears converting to zero and two admin recovery failures. Two mounted owner and four mounted admin cases passed with exact targeted TypeScript, plus six repository checks. No actual prices, orders, staff, data, privileges, or database changed.

## 8 December · staff floor freshness and guest bundle focus

Staff Tables: the exact parent had four mounted regressions including a delayed close and rejected read; the corrected component passed all four and three repository checks. Guest recommendations: two reproduced missing-focus cases and two controls pass after correction, plus two repository checks. Targeted TypeScript checks passed. No hosted customer/staff actions, permission or schema change.

## 8 December · report pagination recovery

Five mounted synthetic owner cases plus two repository checks cover shrinking pages and current-scope reads. Three mounted synthetic admin cases plus two repository checks cover stable keyboard focus, retry, and page correction. Exact parent failures reproduced; no data, role, or moderation action changed.

## 8 December · loyalty activity refresh ownership

Four mounted synthetic loyalty cases and two repository checks passed. Exact original UI failed three timing cases; the failed-refresh control passed on both. No loyalty award, redemption, data, access or hosting change.

## 8 December · staff roster and admin status recovery

V3 recovery changes verified in three simulated mounted checks plus focused contracts and strict TypeScript. No alternate routing, hosted assignments, guest counts, data, access or policies changed.

## 8 December · table-service retry and applied catalog search

Three synthetic customer component checks and one synthetic admin component check passed, plus focused repository contracts/parser and strict TypeScript. No request, order, catalog moderation, hosted data, or permissions changed.

## 8 December · accessible owner chart labels

V3 chart accessibility: the original chart reproduced React warnings about ambiguous title content; five SSR tests and targeted strict TypeScript passed for the correction. No analytics calculation, query or permission changed.

## 8 December · keyboard focus through checkout and analytics

V3 keyboard recovery: focused source/SSR tests, targeted TypeScript and five disposable component interactions passed. Both original components reproduced loss of focus after the initiating control disappeared. No hosted orders, messages, or analytics changes.

## 8 December · structured import receipt recovery

V3 structured import recovery: nine focused repository checks, targeted strict TypeScript, and a mounted-owner-import simulation passed. A rejected recovery never abandons the original request. No upload, SQL, AI, or real menu data changed.

## 8 December · order value report recovery

V3 Order Value recovery passed five committed checks, targeted strict TypeScript, and a disposable admin-route interaction. The read-only report continues to use the existing RPC and permissions; no data, finance, or access was changed.

## 8 December · clean replay requires an explicit baseline

Read-only catalog evidence confirms the initial app table definitions are in the historical staging baseline. No baseline SQL was exported and no hosted history was changed.

## 8 December · accessible owner promotion dialog

V3 owner accessibility candidate: three committed contract checks and one simulated component interaction passed. It does not change promotion, upload, or tenant requests. No hosted promotions or files were created.

## 8 December · intent-only report form and staging schema evidence

V3 report deferral candidate: two committed render checks and two disposable interaction scenarios passed. Staging migration ledger identified timestamp/format drift and verified the relevant current objects for three files without standalone registrations; no migration changed.

## 8 December · independent restaurant support checks

V3 admin scan/navigation candidate: two focused checks and a simulated admin-route interaction passed, along with targeted TypeScript. Fixed two sibling sections sharing a React key. No new data or privilege changes.

## 8 December · owner feedback filters and response details

V3 owner feedback insight candidate: three focused render checks and one synthetic filter/focus interaction passed. The current report scope and owner permissions are unchanged; no public review gating or sentiment analysis was added.

## 8 December · subscription wording and poster recovery

V3 lifecycle and media candidate: ten focused billing cases and five committed poster cases passed, plus two disposable browser-like media interactions. Billing still uses the same requests and gates. Image savings were not measured on the network.

## 8 December · review loyalty changes before saving

V3 loyalty review: twelve focused validation tests and one synthetic interaction passed. Saving uses the existing owner-only operation. Amounts retain exact minor units, stamp balances are not rewritten, and no hosted loyalty transaction was attempted.

## 8 December · offline synthetic restore rehearsal

V3 recovery candidate: two local encrypted-container extraction and embedded database restore drills passed, with matched rows and media hash, reinstated constraints and tenant read scope, and wrong-key/corruption rejection. The drill clock is not operational RPO/RTO.

## 8 December · read-only package impact preview

V3 commercial candidate: ten focused tests and one synthetic inspector interaction passed. Existing billing snapshot only; no new RPC, migration, assignment, access change or charge.

## 8 December · defer dish-detail startup JavaScript

V3 performance candidate: six focused recovery and manifest checks passed. Protected staging PR CI now requires DishDetails outside the ordinary menu's static dependency graph. Compare exact equal-method gzip assets; do not infer physical speed.

## 8 December · separate complimentary and paid water

V3 F05 candidate: 23 isolated service/migration checks and nine helper plus synthetic interaction checks. Normal cart continues to own prices, options and quantities; complimentary service still uses its existing retry and moderation limits.

## 8 December · operator package drafts and foreground alert tone

V3 admin drafts and F15 candidate: 22 isolated package SQL assertions, 11 helper cases and one local UI check; 15 focused sound/alert cases including browser denial and stale mute. No package publication/assignment, charges, hosted write or push service tested.

## 8 December · inline 3D identity and readable imports

V3 F10/F11 candidate: four focused branding cases plus synthetic owner and inline transitions, and 14 focused import checks plus two local interactions. No package changes, new provider requests during testing, or real uploads. Existing native AR handoff unchanged.

## 8 December · visit feedback and owner insights

V3 F07 and F09 candidate: five focused table-status tests and five owner analytics drill-down tests passed in isolated workspaces, plus a synthetic analytics UI interaction. No migrations or new dependencies. This does not verify signed-in hosted views or real rewards qualification.

## 8 December · clearer restaurant rewards entry

F06 first slice: seven customer loyalty tests passed, including real distinctions among the rendered guest, member and reward-ready states. Earn and redemption acceptance still requires legitimate eligible fixtures.

## 8 December · offer imagery from the current menu

F04 guest presentation: six offer tests (three new), including hidden and duplicate media, bounded requests and honest fallback. Owner offer-editor preview still tracked separately.

## 8 December · table workspace and curated Top Dishes

F08, F12 and F14. Six focused staff tests, a synthetic manager UI run, and seven owner tests passed locally. This does not change assignment authorization or create any actual order or dish.

## 8 December · distinct checkout modes

F02 checkout mode and contact details. Eighteen helper tests and two isolated real-component simulations passed; no actual order or WhatsApp message was sent.

## 8 December · compact table tools and bilingual card interactions

First V3 slice addresses Founder observations F01 and F03. Six focused tests cover render semantics, title layout structure, order counts, cancellation, and previous closed sessions. The current V2 baseline and other observations remain independently tracked.

## 8 December · listings without categories

Reproduced the staging preview error at both the menu root and dish URL. The fixture has two published items with null category IDs and no category rows. Added a localized display group and regression tests without changing menu data.

## 8 December · in-app order-value summary

Added a read-only, MFA-scoped order-value summary. Isolated PostgreSQL verified status, currency, decimal arithmetic, restaurant and time isolation. Local UI checks verified the latest selected period wins and amounts are not presented as payments.

## 7 December · reversible listing holds

Implemented explicit report-scoped hold/lift with an atomic item update and a publication guard. Isolated PostgreSQL checked role gating, tenant scope, stale decisions, replay, private history, and lift without relisting. Local React checks covered explicit confirmation, retry without a duplicate decision, refresh on changed state, and the permission-loss callback.

## 7 December · private listing reports

Added listing report intake and a restaurant-scoped private inbox, preserving public menu workflows. Disposable SQL covered auth, tenant/item binding, retries, throttles, snapshot and no menu mutations; React simulations covered signed-out state, true receipt, retry and inbox privacy.

## 7 December · read-only catalog review

Local catalog helper tests, React checks for on-demand loading, retry, search and public dish links, and an isolated PostgreSQL fixture for scope, media matching, authorization and pagination passed. No restaurant records were changed.

## 7 December · restaurant attention queue

Added a restaurant attention queue under the existing MFA gate. An isolated PostgreSQL fixture tested role grants, grouping, unrelated model links, capacity, empty results and the 20-row cap. Local React testing covered retry, detail navigation, and opening the complete directory from previously filtered state. The queue does not report import failures or establish AR playback.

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

## 6 December · keep quantity when dish customization is canceled
- The live 390 px test showed that three portions and an extra totaled Rs 540, but Escape returned focus to a one-unit button. Three isolated actual-handler checks confirm the old reset, the new configurable draft behavior, and unchanged direct add/removal.

## 6 December · place customization above the open dish details
- Seven local cases across the quantity and dialog changes passed. The nested modal test confirms two native dialogs, focus on the options close action, and return of focus and scroll state on cancel.

## 6 December · preserve selected quantity through dish customization
- Five local checks cover extended totals, extras, quantity forwarded to the cart, and single-portion behavior. Dish details now explain that they update the preview only. No real orders or menu changes.

## 6 December · show useful photo loading and retry feedback
- Narrow desktop staging verification exposed contradictory copy on a photo-less dish. Seven isolated checks cover loading, response failure and retry with focus, no unnecessary read when supplied photos exist, and retaining good photos. No uploads or hosted menu changes.

## 6 December · wait for the current table before using its menu
- Seven isolated React cases across the scoped loading and effect changes passed. Simulated old table inventory cannot activate a price timer or a reorder; normal current-table behavior and manual review remain.

## 6 December · show QR loading until the current request resolves
- Three local React checks reproduced the incorrect first-paint error, confirmed genuine missing-menu status afterward, and ignored old replies after table/restaurant switches. No hosted traffic or orders.

## 6 December · reset owner menu search and filters between restaurants
- Three isolated React cases reproduced old filter carryover and verified the restaurant reset, normal same-menu continuity, and manual reset. No hosted menu writes.

## 6 December · restart staff workspace state only on scope changes
- Three local key checks and two simulated actual staff component cases passed. A manager to waiter change goes to My tables instead of falling through to Loyalty; a same-role reconnect stays on Orders.

## 6 December · keep the owner dashboard visible across restaurant roles
- Eight local cases reproduced a blank tab and confirmed fallback, independent existing tab checks, and retaining a regular view. Only synthetic memberships and rendered panels.

## 6 December · reset guest search between different restaurant menus
- Three isolated React cases reproduced old query carryover and verified the reset on restaurant changes without affecting same-menu dish and table navigation. No hosted data touched.

## 6 December · reject incomplete base menu records before pricing
- Eighteen local checks passed across menu/offer validation, the actual demo fixture, and a disposable SQL offer quote. No hosted menus or customer drafts changed.

## 6 December · help diners correct a missing restaurant code
- Ten focused render/action cases passed for missing code, known outage and unavailable dish branches. Only synthetic UI; no table or menu records changed.

## 6 December · ask diners to rescan an ambiguous table link
- Forty-nine focused route, menu entry and isolated scanner cases passed. Confirmed normal, same-table, encoded and legacy links still work; conflicting table keys do not select a table. No hosted orders or customer data touched.

## 6 December · keep the menu available if offers cannot be verified
- Nine focused local tests used synthetic menu/offer responses, including interrupted reads, incomplete results, a valid legacy and current discount, real empty offers, and an unknown menu. No hosted requests, orders or price changes.

## 6 December · recover owner recommendation settings safely
- Thirteen local checks passed across owner suggestion ideas, settings validation, and the simulated editor, with separate local typechecking. An interrupted save retained the draft without a repeated write. No hosted rules were changed.

## 6 December · draft owner-reviewed suggestions from existing views
- Four local helper and three isolated owner UI cases passed, including rule limits, unavailable or excluded dishes, report mismatch and cancellation, keyboard focus, and no write before explicit save. No hosted analytics data read or settings changed.

## 6 December · keep offer and suggestion option labels readable
- Four local DOM/CSS checks verify both color palettes, scoped styles, and preserving native select controls. Actual OS popup rendering and signed-in/device acceptance remain separate. No offer or recommendation settings were changed.

## 6 December · keep suggestions optional when plan details are incomplete
- Reproduced six malformed responses crossing the recommendation API boundary. All fifteen focused tests passed after validation, including retries and valid dish and category identifiers. No new analytics or tracking.

## 6 December · reconcile owner operations report statuses
- Reproduced impossible parsed dates and contradictory state breakdowns. Nine local parser cases and three exact SQL-to-parser checks passed on a disposable fixture, including both periods and a confirmed empty report. No hosted analytics data was touched.

## 6 December · count each staff alert once
- Simulated staff UI reproduced the double badge and verified expired history stays visible without alerts or active controls. Twenty-four focused cases passed across both alert changes and service helpers.

## 6 December · distinguish browser permission from alert delivery
- Seven isolated React cases exercised the original status, failed creation, accepted requests, grouped events, permission-only behavior and denied or unsupported notifications using fake transport. No real notification was sent.

## 6 December · recheck loyalty workspace on restaurant changes
- Four simulated UI checks covered the original previous-restaurant form, ordinary route changes, explicit no-access, reconnect retry and revisiting a previous restaurant. No loyalty transaction or real access test.

## 6 December · keep the staff order queue honest on interrupted updates
- Four isolated React cases covered the original access-denial display discrepancy, retaining rows on malformed reads, and recovering an uncertain order confirmation or session closure. Only synthetic fake responses used.

## 6 December · keep waiter name and shift status truthful on retries
- Three local React checks passed, including original false availability success on an empty reply, retry after a thrown response, and preserving a typed name until a confirmed receipt. No hosted profile or shift changed.

## 6 December · keep manager roster reads and updates reliable
- Ten focused local cases covered older reads overwriting assignments, malformed readback, stuck controls after connection loss, unconfirmed write responses and confirmed writes with failed refresh. No manager assignments or timing changed on hosted staging.

## 6 December · recover the staff restaurant list on reconnect
- Five simulated StaffService cases covered the original lack of retry, successful reconnect, confirmed empty versus malformed data, and a stale reply. It is not signed-in staging verification.

## 6 December · recover staff actions after connection loss
- Reproduced a thrown staff transition clearing its saving state without a notice or queue refresh. Six focused local checks passed against the queue handlers and rejected/pending reads. No staff notifications or hosted operations performed.

## 6 December · retain unconfirmed service attempts across a reload
- Reproduced the original tab reload generating a second identifier after an uncertain request. Sixteen local tests passed across the simulated UI and helper suite, including separate tables/kinds, invalid stored data and successful acknowledgement. No staff contacted or hosted service request sent.

## 6 December · return focus inside an underlying dialog
- Reproduced a nested dismissal leaving no focused control inside the open dialog when the original trigger vanished. Nine focused tests passed across restoration, an existing valid focus target, and current scroll lock and Tab behavior. Browser/native acceptance remains separate.

## 6 December · center active categories within their own strip
- Measured an inset layout where the old calculation scrolled 50px too far. The corrected code targets the chip's center relative to the scroll container, preserving reduced motion. Two dedicated baseline/fix cases and 13 combined menu fixture checks passed. This is simulated geometry, not a native viewport measurement.

## 6 December · improve customer keyboard and reduced-motion controls
- Locally measured the old gold focus color against the light menu background at 2.32:1; the replacement was 6.49:1 on that same background. Local React tests covered reduced-motion preferences, arrow behavior and persistent theme focus. This is not native accessibility certification.

## 6 December · recover customer search and menu sharing
- Reproduced focus loss after Clear search and false copy success after a blocked clipboard. Seven dedicated React checks passed, including exact fallback table link, cancellation, and ignoring stale feedback. No external message or share sent.

## 6 December · keep focus in customer menu categories
- Reproduced keyboard focus moving off the right arrow when it disappeared at the last category. Six focused render/interaction checks passed across both edges, resizing, all-fitting rails, and active section announcements. Actual phone or screen-reader acceptance is separate.

## 6 December · keep the latest structured menu preview
- Reproduced a slow first file replacing the newer preview. Three dedicated simulated React cases pass, and the entire local structured import retry and parser-helper fixture remains green with 13 checks. No file sent to a hosted service.

## 6 December · accept exact two-decimal structured menu prices
- Reproduced the parser rejecting a valid PKR 19.99 price. Eighteen focused tests passed for original reproduction, exact dish and option costs, invalid amounts, and existing option rules. No live menu writes.

## 6 December · confirm structured menu import before clearing approval
- Reproduced different IDs for identical retries. Ten focused local tests passed across the actual structured import UI and receipt helpers; an ambiguous or incomplete reply retains rows and the retry ID, a changed selection receives a new ID, and restaurant switches clear the view. Reviewed the existing database receipt contract; no hosted imports or database change.

## 6 December · recover an unavailable shared dish link
- Reproduced a missing item at a valid restaurant giving an inaccurate missing-menu message and demo label. Five render and interaction checks pass, including the encoded original table and unaffected actual menu/connection errors.

## 6 December · recheck WhatsApp drafts when prices become unverified
- Reproduced a reviewed link remaining available during a later failed pricing check. Three simulated React tests cover hiding the old link, requiring a new review after recovery, and keeping the link hidden after a failed retry. No chat was opened or sent.

## 6 December · keep the cart through a pricing outage
- Reproduced an unavailable price check deleting a saved bundle. Seven focused checks against the guest load/review and cart-send logic passed: stale/failed/partial reads keep the draft, actual expiry removes an item only after a confirmed response, and unverified prices cannot send an order. No hosted orders sent.

## 6 December · keep guest selection until receipt
- Reproduced guest submission reporting success and retiring the retry key without a batch. Twenty-one focused checks passed across the actual guest order API and isolated cart-send handler, including replay, cancellation and explicit rate/availability states. No hosted orders sent.

## 6 December · Urdu names for dish suggestions
- Six local rendering and interaction checks cover the original English-only display, Urdu language/direction, English fallback, unchanged price, and adding the original dish object. This does not translate all recommendation controls or bundle copy.

## 6 December · recover configured menu recommendations
- Reproduced a failed read that suppressed further requests for that menu. Twelve focused local checks passed, including the extracted App effect with a dropped request, no eager plain-menu read, confirmed empty responses and restaurant switching. No new analytics or hosted writes.

## 6 December · paste a QR menu link
- The original form sent the whole pasted link as a restaurant code. Four isolated React DOM checks and ten parsing cases verified the repair, including manual and demo entry, table conflict recovery and keeping separate deployments separate. Native phone scans are not covered.

## 6 December · print only the current menu QR
- In the original owner QR component, switching table could leave the old PNG downloadable under the new filename. Four isolated React checks verified the patched output, pending and failed generation, retry, and switching restaurant. No physical phone scan or actual print was performed.

## 6 December · owner menu stays with the selected restaurant
- Reproduced a slow first restaurant overwriting the second in an isolated React fixture. Ten cases exercised the dashboard and the menu loader: stale loads, switching, failed partial reads, retry, same-menu refresh, previous local edit callbacks and independently available banner controls. No hosted menus were read or written during the fixture.

## 6 December · show confirmed order history states
- Reproduced a false no-orders message during a pending request. Ten local checks passed across simulated React and customer API tests, covering loading, retry, restaurant switching, table reorder, failed sign-out and invalid history response handling. No hosted sign-in or order was initiated.

## 6 December · keep dish instructions with the cart
- Reproduced dropped instructions after repricing, recommendation/replacement of an instructed dish, and accidental replacement of an instructed row sharing a key with a plain row. Twenty-five focused cart/recommendation tests passed with the fix. No orders, reviews or messages sent.

## 6 December · owner menu category controls
- Reproduced a category picker that displayed All while the list showed nothing after the selected category was removed. Seven local checks passed, including the extracted React controls, restaurant switch, active status announcement, and keyboard focus classes. No production or signed-in staging data changed.

## 6 December · owner dashboard keyboard controls
- Reproduced focus loss when the right arrow was removed at the edge in the owner navigation markup running in an isolated React DOM. Four checks verified stable focus, boundary no-op, both directions and scroll events, plus accessible active labels and intact conditional pages. No signed-in staging or physical device acceptance.

## 6 December · customer reorder feedback
- When a dish gained a required choice and its companion bundle expired, reorder could imply some items were restored even though none were added. Six focused tests cover repricing, all-unavailable and partial reorders, current bundles and cart limits. No hosted orders were created.

## 6 December · account favorites
- Reproduced the old toggle choosing add rather than remove when a dish was saved only in the account. Six local synthetic checks cover the baseline, corrected removal without losing other items, unconfirmed writes, guest behavior, and stale account reads/writes. No hosted accounts or saved favorites touched.

## 6 December · operational analytics context
- Two local simulated UI tests reproduced stale results on a 7-to-30-day change and on a restaurant change. A separate error/retry regression stayed green. All three pass with a keyed current report and dismissal of an aborted response. No hosted report data or money changed.

## 6 December · diner service recovery
- Four actual-component checks failed on the baseline and passed after the fix in a simulated React DOM: one failed receipt no longer hides another; service availability returns on reconnect; manual same-page retry reuses the request token; malformed responses preserve last good status. No hosted service requests or notifications sent.

## 6 December · staff request connection recovery
- Reproduced failed recovery/status behavior in the actual queue component with mocked network and child views. Four cases failed before and passed after: invalid reply, rejected fetch, subscription callback during a failed snapshot, and loss of access followed by recovery. No hosted orders, requests, or alerts sent.

## 6 December · staff alert grouping
- Classify every new pending request once and only already-known requests as escalations when urgency rises. Group batches to avoid a burst, and leave the first/unchanged snapshot quiet. Seven local notification tests passed. No push, screen-lock, or actual mobile guarantee.
- Protected assignment rollout: Cloudflare preview 78de7f47-e78a-4da6-98c4-1ebbd88b28f5 at 9d01e70edb07cd3f7548838d6b006ad48430cf59. Repo migration 20261205233000 matches staging migration 20261205233812. No live assignments changed for the test.

## 6 December · protect existing staff table assignments
- Reproduced a stale recommendation overwriting a first assignment with the old manual transfer routine. The draft checks the current roster and makes the final empty-table decision under the same table lock as both assignment writers. Seven isolated PostgreSQL checks passed; see [evidence](evidence/2026-12-06-assignment-recommendation.json). No hosted concurrent run or deployment.

## 6 December · combined staging candidate
- Unified draft fixes #74–#77 without changing their business rules. The staging migration is additive and retains the legacy cart entry point for installed clients. Check the combined CI, exact staging database definitions, and exact protected Pages build before recording deployment.

## 5 December · idle dine-in carts

- Reproduced a false active table in the queue and waiter workload with the previous SQL. The new cart path waits for the first actual order, while a second diner joins an existing active table. Legacy empty rows stay in history but no longer show in staff projections. Owner order analytics already count batches, not opened sessions.
- Nine local PostgreSQL lifecycle checks passed. See [evidence](evidence/2026-12-05-cart-session-lifecycle.json); the fixture runs real source SQL with isolated sample data and representative prerequisites. A separate local DOM harness passed 23 focused tests, including first send on an idle QR, another diner appearing during polling, and an unavailable QR. No hosted orders, migration, or rollout.

## 6 December · staff option controls

- Reproduced two staff configurator failures using the actual React component in a local DOM with a fixture catalog: changing a required portion and replacing/clearing an optional choice. After the fix both passed; the existing multi-checkbox cap still passed. All 15 focused UI and unit tests passed. No order was submitted.

## 6 December · staff draft limits and confirmation

- Local DOM baseline reproduced an enabled 51-unit send and a cleared draft after an empty acknowledgement. The candidate blocks both buttons at 51, sends once after reduction to 50, and keeps the draft after an uncertain result. A retry reuses the pending key until the server returns a batch. Eight focused UI and transport tests passed locally. No hosted cart/order or schema changes.

## 6 December · staff queue refresh ordering

- Keep the latest completed queue response, discard delayed responses after a newer one renders, and invalidate pending results when the polling effect stops. Three regressions cover out-of-order, in-order and stopped effects. No schema, hosted order, or deployment changes.

## 5 December · defer optional recommendations

- Traced the recommendation RPC to the menu startup effect although neither the first screen nor normal browsing renders a recommendation block. Gate the call on a matching loaded menu and an open dish or cart. Keep the existing menu-scoped recommendation result and fallback behavior.

## 5 December · oversized dine-in drafts

- Matched the guest preflight to the SQL limits, added a notice next to the cart's submit button, and left the draft editable without clipping any quantities. The same validation guides reorder. Fourteen focused Vitest cases passed, including no submit call for an invalid payload and one normal call after reducing it.
- Confirmed official application CI measured the previous protected commit's static HTML-entry closure at 122,991 gzip JS bytes and 17,069 gzip CSS bytes. Optional 3D/PDF/admin files are not in that closure. This is build size, not mobile or field timings.

## 5 December · customer menu reading direction

- On protected staging, login and signup with an existing owner session returned to the dashboard; Back returned to the prior Table 2 QR. Keyboard opened read-only order status and switched language. Created no orders or sessions.
- Found missing scoped Urdu reading direction while checking narrow English and Urdu menus. Added RTL to translated menu sections and marked known Urdu strings while preserving English fallback and mixed-input behavior. Added fallback and Urdu-text regression cases.

## 4 December · preserve the current application schema in backups

- Found format-2 export could omit eight current app-owned schemas. Expanded a single reviewed allowlist, selected only present schemas, guarded schema inventory drift, and extended local restore comparison to each application schema. Focused offline suite passed 32 tests. No credentials, permissions, schedules or hosted data changed.

## 4 December · closed status visibility

- The on-demand panel initially displayed the previously served batch in a closed session. Filter the read-only status to open sessions and test a served batch with both session states. No SQL, order, or permission changes.

## 4 December · one complete hosted dine-in lifecycle

- Arsal Staging Table 2: one customer dish with two extras for PKR 130, one submitted batch, waiter confirmation/serve, manager close. Customer draft emptied and the fixture was hidden again. Table 1 and production remained untouched. [Observed evidence](evidence/2026-12-04-staging-table-two-lifecycle.json).

## 4 December · independent table order status

- Added an on-demand read-only customer status view for table QR routes, with deadline, retry, polling, and separate empty/error states without reopening a session. Closed orders are not presented as active. No database changes.

## 4 December · customer draft isolation

- Verified link recovery and staff draft protection on the previous staging build. Confirmed three staging roles sequentially without signing out of Cloudflare Access or touching orders. Documented the shared-cart blocker.
- Added table-scoped cart persistence and guarded old menu/pricing requests. Test covers keeping a legacy restaurant draft intact when a different table cart is created and cleared.

## 4 December · continued engineering program

- Verified exact protected stage and independent order counts. The dining test did not submit: existing customer browser held a Table 1 cart; available operations identity was the owner, not a dedicated waiter or manager. See the [program ledger](REMEDIATION_PROGRAM.md).
- Added staff table/draft safeguards, cart hydration and repricing validation, accessible malformed-link guidance, and measurement-only staging PR checks. Fixed same-tab retry keys being regenerated if storage reads succeed but writes fail; an intentionally new order still gets a new key after a confirmed result. This candidate does not change SQL, billing, production or existing restaurant records.

## 4 December · assisted-order follow-up

- Owner-side draft showed two lines while testing reversed extras; no order was submitted and the synthetic fixture was hidden. The shared canonical key was already present. Made its real draft merge callable under test and reset option controls after successful Add to make each configuration explicit.
- Removed the staff component guard that contradicted the shared disabled-required-group rule. Hosted retest must check both visible extras on each addition and record actual role/snapshot.

## 4 December · master audit remediation

- Reproduced two-decimal option rejection, guest/staff availability mismatch, malformed-route recovery and render-time owner redirect. Integrated focused fixes and regressions.
- Confirmed the sampled synthetic restaurant has no configured poster for any of 11 visible dishes. Applied a non-photographic fallback and separated verified current offers from owner announcements. No existing media or restaurant records changed.
- See [remediation ledger](REMEDIATION_BACKLOG.md) for acceptance, environments and release gates.

## 4 December 2026 · cart and staff draft regressions

- Fixed stale saved carts when a restaurant adds a required option, preserving valid lines and telling diners to re-add affected dishes and select the new options.
- Made staff draft line identity independent of modifier selection order, while keeping different portions, modifiers and product types separate. Added four automated regression cases. Initial application CI passed 358 tests across 72 files and built successfully.
- Confirmed staging manager Overview and Orders load in the existing preview without changing any records. Follow-up staging deployment and signed-in regression checks are tracked separately.

## 4 December 2026 · order recovery and queue visibility

- Preserved existing Windows work and production. Preflight verified the protected preview version, automatic preview branch, isolated staging Supabase target and production build hold.
- Replaced only the staging staff queue function so an open table stays visible irrespective of age. Verified the deployed function matches and execute grants are unchanged. Added the migration using the applied staging version.
- Prepared cart timeouts/retry and damaged-link recovery on the staging baseline, plus tests. Frontend CI/deployment and signed-in UI acceptance are pending.

## 29 November 2026 · M2 variants, category ordering and structured import

- Preserved the central table-order slice. Added owner-managed reusable sizes/modifiers, customer selection, option-ID-only order payloads, server-validated current prices and locked option components. Fixed/percentage offers use the existing pricing engine; bundle carts leave customized dishes out of automatic replacement.
- Added category up/down controls over the existing `categories.sort_order`; the existing recommendation featured-fallback workflow remains the curated Top Dishes path. Added JSON template download, English/Urdu categories/dishes/options, duplicate preview, owner approval and atomic save through `commit_menu_import`.
- Replaced the project-owned two-strike instruction with structured recovery in this branch's `AGENTS.md`; ordinary coding/tool errors are recoverable while security, data-integrity, spending and platform boundaries remain.
- Applied staging-only migration `20261129124244_dish_options_and_structured_menu_import` to `xhmjsqpegnmexqasjuvr`. Metadata/function checks passed for option column, public Urdu/options, option validation, price-row locking, owner-only import execution and existing RLS policies; evidence: [M2 options migration](evidence/2026-11-29-m2-options.json).
- TypeScript passed; 25 focused tests across 6 files passed; Vite production build and build-safety checks passed. Existing large-chunk notices remain.
- Hosted browser acceptance for variant ordering, confirmed option-price snapshots, structured import save, category ordering and cross-tenant/role attack cases remains pending. No preview rebuild, production change, merge, payment, paid AI, WhatsApp send, backup or recovery action occurred in this checkpoint.

Append history; current authority is PROJECT_STATE.md.

## November6–13: product and staging work
Customer/owner/analytics/private-media/AR improvements, Admin/MFA/manual billing/subscription controls and redesign were implemented and staged. Historical evidence includes 208 app tests, operational tests, eight local Auth/TOTP groups and hosted replay/shared-IP/tenant checks. These are prior passes, not all rerun by the checker. [Tracked historical snapshot](history/PROJECT_STATE-pre-continuity.md) preserves the earlier document.

## November13–14: integration and recovery
PRs #36, #37, #34, #35, #38, #39, #40, #41, #42, #43 merged normally under exact approvals. Baseline main 93db1a96f19299166d65208a110f16e446d99558, main CI passed. Hosts remained held on old versions; SQL/new matching endpoints were not activated. [Baseline](evidence/2026-11-14-baseline.json).

The November14 backup used one 300-second read_only:true helper. Encryption/new private R2 upload/readback/disposable restore passed 42 table fingerprints and 52 Storage hashes. Auth/tenant/private-model checks passed within explicit limits; helpers cleaned up, scheduling inactive. [Recovery evidence](evidence/2026-11-14-recovery.json).

## November14: continuity and release preflight — in progress
Branch feature/project-state-continuity from updated main93db1a9. Root unrelated work is untouched. Added canonical AI/contributor documents, sanitized portable evidence, checker/tests and a read-only CI job. No product feature or live configuration change. Exact commit/PR/CI and preflight outcomes will be appended before handoff.

Fresh read-only checks: 22 hosted migrations; new traffic/billing/admission/ar_enabled objects absent; three restaurants; private models/item-photos; no CLI helpers. Staging retains five candidates and newer endpoints. No production release approval is granted for this session.

## November14: independent preflight completed

Clean frozen Node26.13.1/Bun1.4.4 build/browser scan passed; existing large-bundle warning remains. Main CI43530880692 freshly confirmed successful. Three Git baseline SQL definitions freshly match hosted statements;22 history records preserved/zero new candidates applied. Two new traffic-setting names are absent; no values retrieved or changed.

Reloaded provider controls/serving IDs and both rendered menus verified unchanged. R2 inventory31 files/265,387,070 bytes matches; fresh encrypted manifest authenticated52 Storage entries with the existing key. Full restoration results reuse the verified November14 rehearsal; no new export/restore was run.

Exact old-production media bundles temporarily aliased only in staging; new session payload authorized and downloaded GLB/gallery. Aliases removed and absence verified. No production roles/SQL/settings/deployments. Native-process isolation resolved local preflight launch restrictions; no permanent execution-policy change.

[Portable evidence](evidence/2026-11-14-preflight.json), [one complete approval](RELEASE_APPROVAL.md), [operations gates](OPERATIONS_CHECKLIST.md). Five continuity test groups and file/link/state checks passed. Publication commit/PR/CI will be recorded after publication; no merge authorized. Next: explicit complete production scope approval.

## November14: continuity publication

Published commitfc63b0670366b5ee6f22f0a132a873b55fd73c2d on feature/project-state-continuity as [draft PR44](https://github.com/arsaluser-01/zaqoota-app/pull/44), base93db1a9. Both GitHub checks passed: [Application checks43545562829](https://github.com/arsaluser-01/zaqoota-app/actions/runs/43545562829), [Project state and handoff43545563034](https://github.com/arsaluser-01/zaqoota-app/actions/runs/43545563034). No merge, production or backup activation. Read-only workflow has no secrets/deploy actions; required branch-rule enforcement needs separate approval. Subsequent documentation-only evidence clarification does not change application candidate.

Vercel dashboard shows Hobby; official non-commercial restriction recorded as a paid-onboarding gate, not silently resolved through billing. Technical release approval remains pending. Root unrelated local work is unchanged.

## Future entry format
Timezone-aware date; task/branch/base/head/PR; changed files; source versus local/staging/production status; actual tests/evidence; approval used/excluded; failures/limits; one next action. For read-only/uncommitted work, state durable report location and whether repository state was updated. Never invent a self-referential documentation commit hash.

## November14: permanent continuity activation review (not merged)

Reverified PR44 approved-for-review head1e01909cdc9076e1eb728fd3b516cf1871ce80f1: draft/main/mergeable,20 files; both current-head CI checks success, no app/SQL/runtime configuration diff. Existing state accurately distinguishes source/staging/live/activation. Reviewed startup, history, environment evidence and access boundaries; fresh clone does not require chat or ignored artifacts.

GitHub read-only observations: main93db1a9 protected=false; private rulesets403 explicitly requires Pro/public visibility; classic protection403 connector administration limitation. Actual status contexts continuity and verify from GitHub Actions app15368. No settings, billing or visibility change. Prepared exact future configuration and current manual CI/PR-template fallback; mandatory server enforcement remains unavailable.

Minimal review fixes in the same PR: reject duplicate environment identities and require each host for verified release; test partial blocked releases with actual applied counts. Added edited-event revalidation for changed exceptions and a PR template with a fenced (inactive) example. Six checker groups pass, covering missing handoff, invalid state, contradictions, docs-only and visible exceptions. Existing runtime unchanged. Head advances only for these scoped fixes/records; new exact-head merge approval will be requested.

Both hosting dashboards reloaded: Vercel Don't build anything, CF production disabled/previews checked; serving identities unchanged. No production SQL/function/frontend/Auth/billing/backup operation. Next: exact-head source-only approval; later one complete technical-release approval in RELEASE_APPROVAL.md. No source merge or rollout inferred from this task.

## November14: clean-clone portability regression

A tracked-tree archive without ignored artifacts initially failed because Git's Windows CRLF conversion differed from the generated LF summary. This was a validator portability defect, not inaccurate state. Normalized only comparison line endings and added CRLF regression coverage; stale summaries still fail. No application runtime change. Record fresh tracked-tree result and final publication/CI before handoff; this failure is preserved rather than hidden.

## November14: clean tracked-tree verification passed

After the CRLF comparison correction, tracked archive80c6cb63b92a001df2c6e8c9b7160d3e04c9ad9b passed the state checker and all six regression groups without .git, node_modules, ignored reports or chat memory. Tests cover missing handoff, malformed state, contradictory/duplicate hosts, documentation-only edits, visible/hidden exceptions, CRLF portability and partial failed-release records. The normal worktree's actual Git-base coverage also passed.

Git object identities for src, supabase, package.json, bun.lock, vercel.json and scripts/build-safety.mjs exactly match frozen candidate93db1a96f19299166d65208a110f16e446d99558. Continuity changes cannot alter that candidate's runtime artifacts. No app rebuild/device retest is needed for this documentation/validator merge; actual future rollout checks remain gated in RELEASE_APPROVAL.md.

PR44 remains draft/main/mergeable; latest publication replaces1e01909 for future exact-head approval. Mandatory protection is not active; existing CI/manual gate is the fallback. Both hosting holds and serving identities were reverified without changes. No source merge, production migration/function/frontend change, credential creation, billing/SMTP/DNS/Auth change or backup activation. Source-only approval is the next action; the complete production scope remains prepared but unapproved. Current review branch has no uncommitted changes after publication; unrelated root drafts remain untouched. Final exact PR head/CI can be read directly from PR44, not inferred from a documentation self-hash.


## November17 performance sprint
Fetched mainca415ee and created fix/media-performance-staging in isolated worktree, preserving root edits and Corporate Lemon. Used the November16 audit from local continuity commit2fa4f4a; this branch brings forward actual release/audit facts required for a clean-clone handoff. Founder separately approved staging-only Edge instrumentation and passing optimizations plus bounded10/50 tests. Staging model/gallery v4 instrumentation then v5 joined lookups; no SQL changes.720 baseline/routing and360 optimized HTTP calls, no bulk model transfers; expected negative/rate/replay/private-file checks passed. No100/1000 tests. Automatic Mumbai routing preserved after forcedSeoul failed to improve full p95.50-visitor p95 12.00→10.03s; model9.60→5.99s; gallery9.15→7.34s; all workload requests200, one wave each, provisional. Local initial gzipJS495118→151035 bytes including shared runtime, no LCP claim. Local menu/preparation/inline/deep-link/owner-sign-in passed; authenticated owner/Admin and devices unverified. Public1.596MB poster derivatives, visual comparison and alpha-aware metrics prepared, originals preserved. Lossless GLB8270132 bytes vs8500524, all decoded texture pixels and geometry/scene/materials preserved; earlier automatic palette candidate failed pixel equality and was rejected, not published. Both hosting holds verified in dashboards. No production action or rate-limit change. [Report](../performance/PERFORMANCE_SPRINT_2026-11-17.md), [evidence](evidence/2026-11-17-performance.json).

Final verification: TypeScript passed; all222 application tests across39 files passed; all6 continuity test groups passed. Production build passed with isolated staging public config and the expected deferred-viewer chunk warning. Final initial gzipJS151041 bytes (earlier measurement151035 before wording adjustment); no measured LCP claim. Project-state checker passed after bringing forward linked historical release evidence. These documents reconcile already completed operations; they do not execute production changes.

Published draft PR46 https://github.com/arsaluser-01/zaqoota-app/pull/46 at implementation82225809f32040cfd154c88bbca93f3d4f0c6baf. Application CI43951283811 and continuity CI43951283773 passed. No merge or production deployment. This follow-up records publication; it does not change runtime.

Publication safety verified in Vercel dashboard: branch8222580 deployment recordHAB1D83CwARZXGpBq1MukgPgjyJW is Build Canceled because the Ignored Build Step skipped it. This is not a serving deployment. Cloudflare automatic production and preview holds were directly verified; no build-setting changes.


## November18 continuation of approved PR46 staging preview
Exact reviewed head0dc4e5f and CI43951704290/43951704505 verified, fetched mainca415ee; detached exact-source worktree kept clean. Official minimum-scope Cloudflare login protected by Windows keyring after correcting local npm/keyring availability and an invalid scope spelling; no plaintext token accepted. Preview9fb21152 deployed,16 hashes/4routes passed, matched12 Lighthouse runs completed. Found owner/QR origin defaulted to production frontend; corrected supported VITE_PUBLIC_MENU_ORIGIN to staging alias and updated same preview branch to4877ccf3, unchanged source. No production navigation or settings change. Final16 hashes/4routes passed; synthetic owner login/dashboard/analytics/editor-cancel/QR links, ordinary-owner Admin denial, founder MFA Admin navigation observed. Seven read-only owner isolation checks passed after correcting the test membership column (initial HEAD count null was not a data leak). No financial/menu write actions. Android explicitly deferred. Last final-config dish re-open was blocked by browser automatic approval usage limit and was not executed; no workaround. CLI logout succeeded and whoami verified unauthenticated. Production model3/gallery5 source definitions read-only preserved locally for bounded rollback planning; no SQL, Edge or production frontend change. [Report](../performance/PR46_STAGING_VERIFICATION_2026-11-18.md), [evidence](evidence/2026-11-18-pr46-preview.json). Subsequent records are documentation only; PR46 remains unmerged.

November18 final local handoff validation: project-state render/check passed; all6 continuity test groups passed. Only documentation/evidence/synthetic screenshot changed after preview source0dc4e5f. Full application checks at that reviewed head were already green; no runtime rebuild or redundant media load test performed during this continuation.


## November18 PR46 final acceptance and release request
Read current records, clean related branch, fetched mainca415ee; PR46 head51657db draft/unmerged/mergeable with application44174086292 and continuity44174086276 green. Runtime diff versus0dc4e5f remains empty. Founder supplies Android menu/photos/inline/placement/exit-reopen/repeated camera PASS, explicitly no camera errors; deliberately denied permission NOT TESTED; sizing remains separate. Browser access restored through the same approved browser tool (no bypass); fresh final4877 dish reload/preparation/photo/inline3D/desktop unsupported AR fallback/return to photos/menu passed. Retained MFA Admin and synthetic owner dashboard/QR/share links rechecked;7 read-only isolation assertions passed. A browser return-link click failed with a shadow-root targeting error; direct navigation to its already-observed owner href succeeded without changing app source. Both holds freshly read (Cloudflare editor cancelled), serving IDs unchanged, staging5/5 and production3/5 functions verified read-only. No credentials minted or deployments performed. Prepared local-only production build from exact0dc source with existing public production configuration, Node26.13.1/Bun1.4.4, browser safety and no-staging-reference scan passed;16-file manifest recorded. Existing deferred-viewer chunk warning remains. No repeated load/Lighthouse benchmark. [Final evidence](evidence/2026-11-18-pr46-final-acceptance.json). Source/docs publication and CI follow; awaiting one comprehensive release approval.

Final acceptance handoff validation: project-state render/check and6 continuity groups passed; runtime trees unchanged versus0dc4e5f. Only records and a local-only production artifact manifest are being published. Full application checks will run automatically on the final documentation head; no benchmarks repeated.

PR46 release checkpoint 2026-11-17T22:59:01.393Z: merge_verified. {}

PR46 release checkpoint 2026-11-17T23:01:04.942Z: model_deployed_verified. {}

PR46 release checkpoint 2026-11-17T23:02:01.445Z: gallery_deployed_verified. {}

PR46 release checkpoint 2026-11-17T23:04:03.024Z: cloudflare_deployed_verified. {}

PR46 release checkpoint 2026-11-17T23:06:14.903Z: vercel_build_started_no_alias. {}

PR46 release checkpoint 2026-11-17T23:42:16.485Z: vercel_promoted_pending_public_verification. {}

## PR46 coordinated performance release — 2026-11-17T23:52:08.868Z
Approved head2bf67d91bb5428c9973291265a4c76d8ffa2ffde normal-merged as 29e4c76a3f17ffded62ee96beb3785d7cd452fd6; main CI44195081676/44195081738 passed. Model4 then gallery6 deployed, traffic1 unchanged. CF66151621 and Vercel77FitWWyT now serve frozen0dc4e5f. Both actual16-file artifacts scanned/verified; four deep routes per stable host. CF owner privately signed in: analytics and cancelled read-only editor passed; owner Admin denied. Both inline models ready; expired/session/foreign-restaurant media checks passed. No SQL, content/asset/billing/Auth changes. Provider export formatting and one blocked navigation safely resolved as documented; no security controls weakened. Both holds reloaded; both CLI logouts verified. Physical device and scoped write acceptance remain explicitly incomplete. [Ledger](evidence/2026-11-18-pr46-production-release.json).

## Android permission-denial correction — 2026-11-18T00:56:15.711Z
Founder physical production permission-denial recovery FAILED; other reported Android checks PASS; scale excluded. Source investigation confirmed installed model-viewer4.4.0 module-global WebXR block after denial; six-line Bun-managed patch preserves cleanup and propagates NotAllowedError/SecurityError without permanent block/automatic retry. App pending-attempt race corrected; accessible retry/settings guidance added. New fix branch from fetched main29e4c76; prior release-only handoff carried as211b86f.229 regression tests/typecheck/build and frozen install passed;5 real-library simulated tests and actual-component local browser cases passed.390×844 screenshot recorded; no actual phone/hosted staging acceptance claimed. Prepared isolated staging artifact, no deployment; server stopped. Both holds directly read; no settings saved, source merged or production changed. [Report](../AR_PERMISSION_RECOVERY_2026-11-18.md), [evidence](evidence/2026-11-18-ar-permission-recovery.json). Next gate: one explicit staging-preview approval.

Implementation commit f55576a5a9bc3ed3b3d79a8be3d4bdb8d872e555 published; prepared staging artifact rebuilt after trimming only generated patch-header whitespace, all16 bytes/hashes unchanged and5 installed-library lifecycle tests re-passed. No deployment performed.

Draft [PR47](https://github.com/arsaluser-01/zaqoota-app/pull/47) opened for the Android recovery fix. Actual prepared16-file hashes independently matched the prior manifest after patch-header cleanup. Hosted staging remains approval-gated; no merge/deployment.

## PR47 approved staging preview and failed physical acceptance — 2026-11-18T18:57:32.854Z
Founder approved exact54097be only. CI/head/artifact reverified, official scoped Wrangler login in Windows keyring; deployed Preview f100b2a9-c9d4-4cb8-bcf0-eb54f4fe3a91 to existing staging project, isolated backend xhmjsqpegnmexqasjuvr.16 unique+alias file hashes and4 SPA routes each passed; real menu/dish/gallery/inline and desktop unsupported fallback passed. Authenticated owner QR origin and founder MFA Admin navigation passed;7 synthetic owner isolation/Admin assertions and10 media assertions passed (11 Edge calls, no scripted GLB download). Founder physically reports retry guidance absent and repeat tap no-op: FAILED. Not promoted or treated as production-ready.
Local extended simulation reproduced browser-resume clearing guidance and invalidating a rejection. Additional minimal source correction prepared on same fix branch,229 regression tests/typecheck/build passed; separate staging candidate manifest preserved, **not deployed**. Original54097be remains hosted. Both production holds reloaded; Wrangler logout verified; local server stopped. No backend/production/scale/media mutation. [Evidence](evidence/2026-11-18-pr47-staging.json). Next gate: new source review and exact-head staging approval, not production approval.

## November19 approved PR47 corrected-preview execution — 2026-11-18T19:09:32.032Z
Exact56d74cb/clean source/CI16 artifact+5 input hashes verified; both production holds directly reloaded. Official account/user-read+Pages-write OAuth stored in Windows keyring, correct account verified. Replaced only existing staging preview branch:9007826a-da8d-4914-a0d8-3159b1684159, source56d74cb, isolated backend; prior failed immutable f100b2a9 preserved.16 files and4 routes each on immutable+alias passed, browser safety/QR origin correct. Real customer private-gallery/inline and retained authenticated owner/MFA Admin passed;17 isolation/media assertions passed (11 scripted Edge calls). Desktop unsupported AR handled; physical denial/restoration/placement/exit results remain pending, separate from prior failure. Scoped CLI logout verified. No code/runtime modifications, merge or production/backend change. Conditional frontend-only release proposal prepared, not actionable before physical gate. [Evidence](evidence/2026-11-19-pr47-retest.json).

## November19 device follow-up — 2026-11-18T19:14:11.973Z
Founder reports Techno Camon30s / Chrome157.0.8103.78: after reported Never allow, repeated taps do not prompt; reloading the same web app prompts again. General positive feedback is not separate placement/restoration/relaunch acceptance. Earlier permanent-block-only explanation is insufficient for this reload-dependent behavior. Recorded unresolved, not fixed or automatically attributed to Chrome policy. Asked exact prompt and pre-reload Camera/AR permission states and whether guidance appears. No source correction, deployment or permission/settings change made. [Evidence](evidence/2026-11-19-pr47-retest.json).

November19 clarification 2026-11-18T19:17:03.961Z: founder reports three permission choices (allow while using site / allow this time / never allow).9007826a stays denied even after reload; only previous/other addresses re-prompt. Corrected the prior same-origin interpretation. This is consistent with Chrome origin-specific persistent denial; visible guidance and explicit settings-restoration recovery still need confirmation. No code/deployment/permission setting change.

## Android follow-up 2026-11-18T19:25:06.815Z

November19 founder confirms latest staging shows no retry/settings guidance after denial (FAILED). Manually restoring site permissions and reloading makes AR work (PASSED, founder-reported); recovery without reload is unverified. Persistent Never allow is browser policy, not the guidance defect. Source inspection places the alert inside scrolling details while the AR action is in a separate fixed footer: off-screen feedback is a hypothesis, not a verified cause. No code, deployment, browser-permission or production changes. PR47 remains unmerged and release-gated. Source reviewed only; application tests not repeated because runtime is unchanged.

## PR47 root-cause/local UX correction 2026-11-18T19:41:03.340Z

November19: reproduced clipped denial alert in actual DishDetails at390×844. Moved feedback into AR footer with explicit same-context reload and concise Chrome settings guidance; model-viewer patch unchanged. Added opt-in local/exact-staging sanitized traces.232 tests/typecheck/build/frozen install and6 continuity tests passed; browser real-component/modal simulations passed. Genuine phone event timeline remains unverified. Old9007826a guidance FAILED; manual permission restore+reload PASSED by founder. New source is local, unmerged, undeployed; next staging deployment needs separate exact-head approval. Production unchanged; holds not freshly provider-rechecked this local session.

[Detailed timeline, test limits and staging/device procedure](../PR47_GUIDANCE_ROOT_CAUSE_2026-11-19.md). Remote PR head at start31ea6da, local documentation follow-upf4db3a9; main fetched29e4c76, related branch reused. Root unrelated work preserved. No backend calls, CLI login, hosting/config changes or deployment. Local fixture server stopped; no new paid service.

## Final planned PR47 staging execution 2026-11-18T19:51:14.618Z

November19: approved PR47 sourcec9c24c97ff0847b580fe6a451c567bc110da11f6 published; application/continuity CI passed. One isolated Previewb178c40b-35e2-44fb-9821-1e1d192faeea deployed on staging backendxhmjsqpegnmexqasjuvr.16 immutable+alias artifact hashes and4 routes each passed; real synthetic menu/photo/inline/desktop AR fallback, authenticated owner/MFA Admin and17 scoped tenant/media assertions passed. Local390×844 denial warning/reload tested; actual hosted Android denial/restoration/placement is awaiting founder, not claimed passed. Both production holds reloaded active; CF production66151621 unchanged; no production/backend/media/scale changes. Wrangler logout verified. Final planned iteration: if physical retest fails, record and STOP for founder prioritization; no automatic patch cycle.

[Execution evidence](evidence/2026-11-19-pr47-final-preview.json). Only normal synthetic Auth/session/analytics/admission traffic, no content edits. Final device prompt sent; results not yet supplied. New handoff changes are documentation-only and do not replace the deployed sourcec9c24c97ff0847b580fe6a451c567bc110da11f6.

## Founder physical feedback 2026-11-18T19:54:15.691Z

November19 founder final-preview feedback: guidance is visible and Reload this dish reloads the app. Another AR tap does not prompt; founder confirms the same site permission is still Blocked. Record guidance and reload as user-reported PASSED, while recovery after manually allowing permission on b178c40b remains unverified. Reload does not remove Chrome’s saved denial. No new application defect is established by absence of a prompt while Blocked. Placement/exit/relaunch/photos/inline not separately reported on this candidate. No source patch, redeployment, merge or production change; final-iteration stop-for-prioritization rule remains.

## Authorized PR47 release preflight 2026-11-18T20:37:32.987Z

November19: founder confirms finalb178c40b guidance, reload, restored permissions+reload, table placement and exit/reopening PASSED on Tecno Camon30S/Chrome. Browser remains blocked until user changes permission, expected policy. Complete unchanged PR47 frontend release authorized. Runtimec9c24c97ff0847b580fe6a451c567bc110da11f6; latest pre-record PR headec89f21 CI passed and only docs differ. Both holds/serving IDs and32 rollback asset hashes verified; production counts3 restaurants/8 dishes/52 objects/27 migrations; model4/gallery6/traffic1 unchanged. Production build passed existing public config/patch/credential scans. No production change yet; next normal merge/mainCI thenCF/Vercel sequence.

## 26 November 2026 · WhatsApp ordering draft
Implemented client-side WhatsApp review and handoff plus tenant-scoped owner settings on a separate feature branch. Passed 24 unique focused tests, TypeScript, build, embedded PostgreSQL permissions, and mocked 360 px Edge checks. Physical WhatsApp and full Supabase integration remain open. No hosted changes.

## 29 November 2026 · Milestone 1 customer-menu refinement
Implemented compact customer header/navigation, explicit Offers view and richer promotion cards, accessible fulfillment choices, actionable bundle recommendations, multiple table-service request receipts and owner navigation scroll controls. Added focused cart bundle-upgrade and receipt-token tests. Review found and fixed a partial-bundle replacement edge case. Verification: 20 focused tests passed; TypeScript, production Vite build and both build-safety checks passed; project-state validation passed; diff check passed. Existing model-viewer chunk-size warning remains. Preview still serves earlier source; no staging, production, DNS, Hostinger, R2, backup or paid-service changes. Staff workspace was opened; owner-mode showed one waiting request and existing table/team setup. Physical phone, independent waiter session and hosted Realtime remain unverified.

## 29 November 2026 · Milestone 1 protected preview
Pushed commit `769d5c1e15c8dd2b8de3785feea5ddc0f160a082` to `codex/commercial-demo`; Cloudflare Pages preview deployment `29890cfa-398c-43ce-8a2f-bb301436e2bb` succeeded and updated the stable protected alias. Draft PR #58 body updated with 20-test/build evidence and limitations. Hosted browser confirmed Offers navigation/cards and checkout bundle replacement suggestion; `/staff` owner session showed one waiting bill request and team controls. No menu, cart, request, membership or assignment was changed during verification. Physical phone, separate waiter login, owner importer controls and live Realtime remain pending.

## 2026-11-29 — Milestone 1 closeout and Milestone 2 central ordering

- Source checkpoint: `d25b1a86083b751d5685608559014c882c76241f` on `codex/commercial-demo`; Cloudflare Pages preview deployment `53772ac9-f71d-42ed-b537-03a843b37139` served the isolated Supabase staging backend.
- M1 high-confidence corrections include per-request-type pending state and larger, labeled customer/owner navigation controls. Tracker retains the visual/device items without claiming physical-phone acceptance.
- M2 central workflow used the existing menu, cart and offer pricing. A synthetic Table 1 batch of 9 items (Rs 6,273) was submitted and confirmed by staff; a second Mint Lemonade batch (Rs 320) was submitted and confirmed. Customer view displayed both batches and Rs 6,593 running estimate. The POS remains authoritative for billing.
- The first real submit exposed a confirmed SQL variable overwrite when no discount matched. Corrected with staging migration `20261129113535_retain_base_dish_price`; central schema migration is `20261129112240_central_table_orders`. The same idempotent payload then succeeded. Both migrations are staging-only.
- Verification: 24 focused Vitest tests passed across 6 files; TypeScript and Vite build/build-safety passed before the SQL-only correction. Hosted status used 10-second customer and 15-second staff polling; no Realtime was claimed. Physical phone, separate waiter session, cross-tenant attack, POS bill and option pricing remain unverified/incomplete.
- No production, DNS, Hostinger, R2, backup, paid AI, WhatsApp send, or merge action occurred. Existing `dist-build-check/` and `mock-menu-upload.png` remained untouched. Evidence: [2026-11-29 hosted order workflow](evidence/2026-11-29-m2-orders.json); [27-point tracker](REQUIREMENTS_TRACKER.md).

## 2026-11-29 — Milestone 2 staging security closeout

- Confirmed anonymous roles cannot SELECT private order lines and authenticated users have no direct UPDATE/DELETE privilege. A no-op update against an existing confirmed synthetic line was rejected by the immutable-history trigger with SQLSTATE 23514; no row changed.
- In a nested staging transaction, same idempotency key + payload replayed the same batch; changed payload with the same key was rejected with 23505. The synthetic session and batch were rolled back. A random customer status token returned null.
- The first replay harness run failed because its assertion inverted the expected replay flag; the SQL statement rolled back. Corrected the assertion and reran successfully. This was a test-harness error, not an application defect.
- Cross-tenant checks between two distinct authorized principals, the complete owner/manager/waiter matrix, concurrent submissions across separate connections, and phone testing remain open. No source-code defect was confirmed, so no feature source changed.
- Corrected the obsolete two-strike rule in the untracked root AGENTS.md instruction file; the commercial-demo branch AGENTS.md already contained structured recovery guidance. Preserved untracked demo artifacts.

## 2026-11-29 — Milestone 2 concurrent and waiter-role verification

- Two simultaneous staging SQL calls on separate backend PIDs used the same authorized Table 7 customer token, idempotency key and payload. Both returned the same single batch (one initial result and one replay); same-key/different-payload was rejected. The synthetic batch was canceled and its session closed in the owner UI; audit history remains.
- The existing manager membership shares the owner auth identity. `service_restaurants()` deliberately prioritizes owner, explaining why that signed-in email sees Owner operations; this is not evidence of manager-only access.
- The separately authorized waiter account was authenticated in the in-app browser. Its workspace showed `WAITER SHIFT`, only the assigned Table 1 order batches, and no manager assignment or owner setup controls. Service requests were empty, so accept/complete and waiter request visibility were not exercised.
- Staging metadata shows four synthetic restaurant records and three owner principals. Cross-tenant attempts with distinct authenticated principals and manager-only permission checks remain unverified. No application code, production data, or deployment changed.

## 30 November 2026 — Milestone 3 staff-assisted ordering checkpoint

- Implemented a staff composer on the existing central table-order path. It loads assigned tables, current dishes/options and bundles; staff can submit another batch into the same dining session. Server-side price, option, promotion, bundle and idempotency checks remain delegated to `submit_table_order`; accepted lines are immutable under existing policy. New `submitted_by` attribution is returned only in the private staff queue summary.
- Reviewed and applied staging migration `20261130100000_staff_assisted_ordering`. Tightened the internal summary helper to revoke all client execution; staging ACL inspection confirmed anon cannot execute catalog/submit/helper, authenticated may execute catalog/submit, and authenticated cannot execute helper.
- Provisioned only one synthetic staging preview dish / zero AR entitlement for `M3 Isolation Demo`, with a 7-day expiry. Saved synthetic `Synthetic M3 Test Dish` at Rs 100 and published the menu. Verified `is_published=true`; customer URL is the Cloudflare Pages preview route `/m/5d725523`.
- Focused local staff tests: 2 passed; TypeScript and Vite production build passed; existing large-chunk warning remains. `scripts/dev-preflight.ps1` records the working Codex Node 24 + installed local entrypoint method; npm.cmd is unavailable.
- Not yet verified: preview deployment of the new source, authenticated staff-assisted order, confirmation/customer visibility/attribution, cross-tenant tests, distinct manager-only role, device behavior. Current staff browser tabs were signed out. An earlier QR service-controls link navigation timed out; no data was affected. No production/merge/payment/paid AI/WhatsApp/backup changes.

## 30 November 2026 — Protected preview deployment

Cloudflare Pages API reports preview deployment `d818e8f5-21d5-446f-9dc6-0dc205b885d1` succeeded for commit `df8d0fe54c2ea8a15ceba61c28214e57740d0309`; stable alias `https://codex-commercial-demo.zaqoota-app.pages.dev` is attached. Pages project configuration has production branch `production`, production deployments disabled, and only `codex/commercial-demo` included for preview. The preview environment targets Supabase staging project `xhmjsqpegnmexqasjuvr`. Hosted `/staff` rendered the service workspace but remained on “Loading your service workspace”; tabs had signed-out state. No live staff order was claimed.

## 30 November 2026 — Waiter navigation and browser alert increment

- Added a role-gated, fixed five-destination waiter navigation bar on narrow screens; manager and owner navigation stays in the workspace header and owner settings remain owner-only.
- Added opt-in browser notifications for new service requests and urgency escalation. Notification text contains only request type and table number. Browser permission is requested only after the staff member presses “Enable browser alerts.”
- The service queue polls every 15 seconds while active and every 60 seconds while the tab is hidden; status text now distinguishes an active Realtime subscription from the polling fallback. Browser/tab suspension, actual OS delivery, locked-phone behavior and guaranteed background push are not asserted.
- Fixed the dev preflight script's PowerShell 5.1 parse incompatibility. Verified preflight on Windows PowerShell 5.1 / Node 24.22.3. Focused tests: 8 across four files passed; TypeScript and production build plus both build-safety checks passed. Existing 1 MB `model-viewer` chunk warning remains.
- Commit `8ad231567e0fa96e97c6d1c1dffecebf636580a4` pushed to `codex/commercial-demo`; Cloudflare Pages deployment `2716351a-c374-4aa5-a87f-43846bbb0ccb` succeeded for preview. The Pages project limits preview branch to `codex/commercial-demo`, has production deploys disabled, and preview Supabase host is `xhmjsqpegnmexqasjuvr.supabase.co`.
- Hosted browser reloaded the already authenticated manager tab and showed Manager operations, the new alert opt-in and polling label, active Table 1/open session and other QR-enabled/no-session states. It did not exercise waiter-only navigation or request notification delivery. Requested exact viewport screenshots and physical-phone testing remain outstanding.
- No migration was required. No new database rows, production settings, merge, payment, paid AI, WhatsApp send, backup or recovery action occurred. Cross-tenant two-principal checks and separate waiter acceptance/escalation still require distinct authenticated browser principals.

## 30 November 2026 — Milestone 3 manager dispatch and order verification

- Hosted manager-only workspace showed the Manager operations role, saved display name “Staging Manager,” and waiter assignment counts for Tables 1–2. A synthetic customer Call waiter request reached the manager queue and was dispatched to the waiter assigned to Table 1. After a manager page refresh, workload showed one open request, matching a scoped staging count. The customer still saw “Waiting for staff” until waiter acceptance.
- Hosted manager-confirmed staff-assisted batches 5 and 6 used 1.5 L Mineral Water with ice (Rs 330) and Half Chicken Karahi (Rs 850). The customer Table 1 running-order view displayed all six confirmed batches and Rs 8,953 estimated total. The POS remains authoritative for the final bill.
- Staging readback confirmed `submitted_by` on both batches and joined each to manager role/display name “Staging Manager.” The customer-facing audit label is present in the Orders UI, but it does not expose the actor’s display name.
- Applied staging migration `20261129232646_staff_dispatch_profiles`; it adds display names, assigned request dispatch/reassignment and waiter escalation RPCs with role/table checks. ACL readback confirmed anon execution denied and authenticated execution granted. Private WebSocket delivery was not established; UI indicates automatic polling fallback.
- Latest code commit `373215fe4f60c232ab07727db4e43f7bf86e6c77` is on `codex/commercial-demo`; Cloudflare Pages deployment `bd517f16-4d15-4280-b85b-ea698c20f8eb` succeeded for the protected staging preview. Focused local verification: 8 tests across 3 files, TypeScript and Vite build passed; large chunk warning remains. PR #58 body updated; it remains draft/unmerged.
- M3 staging fixtures now include an active Table 1 and open dining session. An Arsal manager URL carrying the M3 restaurant ID still rendered Arsal Staging; this is only a UI-level tenant-scope signal. Distinct-principal authenticated cross-tenant RPC checks, waiter-side acceptance/escalation, and actor attribution remain pending. No production change, merge, payment, paid AI, WhatsApp send, backup or recovery action occurred. Evidence: [hosted M3 manager and order verification](evidence/2026-11-30-m3-manager-dispatch.json).

## 30 November 2026 — Staff floor and tableside ordering UX

- Commit `f41a908eb50fe96c8d6e3f207035ace636775786` adds a live floor summary for active sessions, QR-ready tables, open requests and unassigned tables; a denser image catalog; tablet side-by-side menu/draft layout; and a mobile draft estimate/submit strip above waiter navigation. Estimates are explicitly pre-promotion; server repricing remains authoritative.
- Focused local checks passed: 7 tests across 4 files, TypeScript, Vite production build and output bundle-safety. The existing large model-viewer chunk warning remains. No migration or data write was needed.
- Pushed to `codex/commercial-demo`; Cloudflare Pages preview deployment `23bb9432-588b-42d3-9f45-7dae1d37ab2e` succeeded for isolated Supabase staging. Authenticated manager reload showed Active 1, QR ready 6, Unassigned 5, Open requests 0. Before/after browser screenshots were captured in-session at the available viewport but not exported to repository artifacts.
- Current tabs are manager sessions. Distinct waiter-only flow, two-principal cross-tenant authorization and exact 390×844/768×1024/1440×900 inspections remain unverified. No production change, merge, migration, payment, paid AI, WhatsApp send, backup or recovery action occurred. Evidence: [staff UX checkpoint](evidence/2026-11-30-m3-staff-ux.json).

## 30 November 2026 — Staff preparation notes

- Added optional 240-character preparation notes to the existing staff-assisted central order submission and staff queue. Notes are stored separately from customer batch summaries. Attribution names continue to appear only in the staff summary.
- Applied staging migrations `20261130100553_staff_order_preparation_notes`, `20261130101111_staff_order_attribution_name`, and `20261130101605_fix_staff_order_note_batch_scope`. The latter fixes SQLSTATE 42702 by using `v_saved_batch` instead of the ambiguous `batch_id` variable.
- Hosted manager submission/readback confirmed Table 1 Batch 7, Mint Lemonade at Rs 320, status submitted, staff actor and “QA-only: sauce on the side”; no waiter flow is claimed. Focused tests, TypeScript and build passed before the SQL-only correction; the corrected RPC succeeded in staging.
- Pushed `e48dbfbf356a46ab32e864ba097802766437396e`; Pages preview deployment `d4ebda59-7ac2-4f10-a9e4-9a5051332ec7` succeeded. Two-principal cross-tenant, waiter-only, actual notification receipt, and requested responsive breakpoints remain open. The in-app viewport control did not resize the current 742×744 page.

## 30 November 2026 · Bill request recovery and cart-aware bundle eligibility

- Traced the synthetic Table 1 requests `af8a6d67-6df4-4d4a-8e4e-576bbe42fb2c` and `df59026d-b429-40dd-af8c-ff9bb70681fa`. The earlier row was pending/escalated while the waiter page was suspended; both appeared after the waiter view resumed. The fresh request was accepted/completed and customer status updated. No backend/query defect was confirmed. No OS or audible notification receipt was observed.
- Added queue response normalization with regression coverage for waiter, bill, water and assistance rows plus malformed kind/status rejection. This protects client rendering but does not replace authenticated backend authorization testing.
- Fixed a cart-aware recommendation defect: a “Complete your meal” replacement bundle could be suggested while required loose bundle components/quantities were missing or customized, although applying it would fail. Replacement suggestions now require all loose contents and quantities; the dish-detail add-on path remains unchanged.
- Verification passed: 12 focused tests, TypeScript, production build and both build-safety checks. Existing large model-viewer chunk warning remains. No staging migration/data change was needed.
- Commit `a0fb62d9519d0178ef14b42bfd9d91ee86b9fb02` was pushed to `codex/commercial-demo`; Cloudflare deployment `f870cc9e-4355-40c6-b18d-2bedbf4542ab` reports success at the protected preview. PR #58 updated, still draft/unmerged. Vercel PR check was skipped.
- Remaining gates: live two-tenant reads/writes, direct unassigned-table waiter RPC denial, actual notification receipt, exact viewport screenshots and physical-device behavior. Current in-app tab is a manager; native Edge remains minimized. No production or hosted staging mutation occurred.

## 30 November 2026 · Bill-request trace and customer loyalty history

- Read-only staging trace confirmed both reported Table 1 bill request IDs remain stored and are completed. The earlier request was created at 11:29 UTC and accepted at 13:17 UTC; the second was accepted about 45 seconds after creation. This is consistent with delayed observation during a suspended waiter page, not a missing-row or request-kind filtering defect.
- Staff queue now triggers immediate reconciliation on `window.focus`, `online`, and `visibilitychange`, in addition to existing 15-second active and 60-second hidden polling. Focused test covers listener invocation and cleanup; the existing supported-kind test includes `bill`. No OS/browser or audible notification delivery is claimed.
- Added staging migration `20261130232543_customer_loyalty_history`: indexed per-member activity history and a bounded 20-row/page customer RPC keyed by the existing random card credential. Public response excludes staff identifiers, receipt references, purchase values, and adjustment notes. It was applied only to isolated staging; catalog check confirmed security-definer with empty search path, anon/authenticated execute and an empty response for an invalid capability.
- Customer loyalty card now renders recent stamps/rewards with a load-older action. Staff queue wake-up and loyalty UI/API tests passed (12 across two files); TypeScript and production build/output safety passed. Existing >500 kB `model-viewer` warning remains.
- The available in-app browser remains a manager session. Edge is minimized and the supported UI API cannot activate it, so no separate waiter/M3 owner session or authenticated two-tenant backend matrix was tested. PR #58 remains draft/unmerged; this checkpoint uses staging only.

## 1 December 2026 · Optional customer accounts and retention

- Added optional customer email-link accounts in a separate Supabase auth storage namespace, account-scoped restaurant favorites while preserving guest device favorites, signed-in eligible order history, and reorder through the existing cart/current menu validation. Historical guest orders are not backfilled or exposed. Private staff preparation notes and internal IDs are omitted from customer history.
- Reviewed and applied `20261201125500_optional_customer_accounts` only to isolated staging `xhmjsqpegnmexqasjuvr`. Catalog metadata confirms `customer_favorites` RLS and own-user policies, an order-link trigger, an authenticated-only history RPC with empty search path, and authenticated-only signed-in table submission. No production change.
- Four focused test files passed (10 tests); TypeScript, production Vite build, build-safety pre/post checks and `git diff --check` passed. Existing large model-viewer/PDF chunk advisory remains.
- Commit `672d8c4cd7be1ae25c75ce4dad780a9a1f7d1c2a` was pushed to `codex/commercial-demo`; Cloudflare deployment `09cf75a7-0e7e-4f64-9cc5-0b0dde1499e2` succeeded for that commit and targets staging. Preview customer account route rendered; no email was sent or authenticated customer workflow verified.
- Hosted manager accepted/completed synthetic Table 1 water request `28741caf-5252-4382-b10f-df04ba0fbb6d`. The hidden customer tab still showed “Staff on the way” at observation; foreground refresh was not rechecked. The browser notification control yielded no permission prompt, so notification delivery is unverified.
- Cross-tenant user-principal read/write checks, waiter-only direct unassigned-table denial, customer Auth/session testing, target viewport captures, physical-device behavior and loyalty POS settlement remain open. No identities were impersonated, and no production, merge, payment, paid AI, WhatsApp send, backup, DNS, Hostinger or R2 action occurred. Evidence: [customer retention checkpoint](evidence/2026-12-01-customer-retention.json).

## 1 December 2026 · Customer status reconciliation and loyalty duplicate-code guard

- The authenticated staging manager accepted and completed synthetic Table 1 water request `28741caf-5252-4382-b10f-df04ba0fbb6d`. After returning the customer menu to foreground, its recent water request rows showed `Completed`. The menu hides request IDs, so this is a UI recovery observation rather than exact UUID-to-row proof. No browser/OS notification receipt appeared.
- Review found that a duplicate receipt-reference conflict in `loyalty_operate` returned `duplicate_purchase` without consuming the row-locked five-minute award code. A holder could retry the same code with another receipt reference. New migration `20261201132000_consume_duplicate_loyalty_code` clears the same member code fields in that conflict branch, without changing balance or inserting a ledger row. Existing tenant/operator checks, unique reference constraint and `FOR UPDATE` are preserved.
- Applied the replacement only to isolated staging `xhmjsqpegnmexqasjuvr`. Read-only catalog verification shows the function remains `SECURITY DEFINER`, `search_path=''`, anon execute denied and authenticated execute granted, with duplicate-code clearing in the stored definition.
- Local checks passed: 6 focused tests across the loyalty UI and migration-contract files; TypeScript; Vite production build; build-safety precheck and output check. Existing large PDF/model-viewer chunks trigger the known Vite warning. No live loyalty award or redemption transaction was run because no verified qualifying receipt was available; no synthetic paid order was fabricated.
- The user supplied a test inbox and authorized one email-link sign-in; the user reports opening it, but the in-app customer account page still shows unsigned-in. Do not claim authenticated account acceptance; the link may have opened in another browser context. No second link was sent.
- Authenticated two-tenant read/write checks, direct waiter unassigned-table denial, actual notification receipt, live duplicate/concurrent loyalty tests, exact target viewport screenshots and physical-device behavior remain open. See [loyalty safeguard evidence](evidence/2026-12-01-m4-loyalty-duplicate-guard.json).


## 3 December 2026 · Requirement 15 and measured staging sample

- Confirmed manual assignments, availability, manager workload metrics and timed escalation/dispatch already existed; no load-aware assignment action was present.
- Added a manager-triggered suggestion for an unassigned table. It ranks available waiters by active sessions + open requests, then assigned tables and stable user ID; it refreshes manager data before using the existing manager-protected reassignment RPC.
- Five focused ranking tests passed. TypeScript passed with the current remote component in a temporary probe and the helper. No staging assignment, migration or deployment was performed/verified.
- Read-only `/owner` asset inventory: 9 scripts, 2 stylesheets, one Supabase token resource, no image/font/video assets observed. Deferred model-viewer remains in source. One-hour staging edge log counts: 29 service queue, 14 staff order queue, 7 manager settings. Response byte metadata and browser Resource Timing were unavailable/incomplete; no egress total or mobile speed is claimed.
- Operator code review found package/capacity/expiry and charge/receipt verification controls; the reviewed operator route did not expose restaurant creation, and per-feature entitlements for all eight feature groups were not evidenced. No operator MFA, billing or package action was performed.
- No staging data/schema, Access policy, production or deployment configuration changed. Customer account/loyalty acceptance remains founder-assisted; PR #58 remains draft and unmerged.

## 20 December · Versioned package feature checklist

Added an operator-MFA checklist for unpublished package versions. It uses the existing immutable draft version and audit reason, and displays selected features and changes from the parent draft. Explicit empty and legacy unconfigured are distinct. No publishing RPC, package assignment, restaurant access, paid term, or production change is part of this candidate.


## 20 December · Admin Overview and billing follow-up

Consolidated duplicated Overview shortcuts and put media/package counts and recent actions under More overview details. Billing prioritizes recorded receipts and stale or existing renewal charges before new follow-up. The receipt guard protects unverified linked payments in the database, not merely the latest payment-history display. Existing audit, entitlement, posting, verification and allocation rules stay in force. Background outbound renewal reminders and automatic charging are not part of this change.
