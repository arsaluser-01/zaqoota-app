# Stage 1 — Backend and security verification

This is the historical 7 November audit. See [the 8 November implementation status](STAGE_1_IMPLEMENTATION_STATUS.md) for completed fixes, live verification, owner-approved deferrals and remaining acceptance gates. The original observations below remain an audit record, not the current deployment status.

Observed: 7 November 2026 (Asia/Karachi). Status: **initial audit recorded; exit gate not passed**.

Scope comes from `PROJECT_STATE.md` (Stage 1) and the local draft `docs/ZAQOOTA_SRS_AND_PRODUCT_PLAN.md` (delivery phase 1, FR-01/08/09/10 and NFR-03/04/05/06/08). The SRS is a product draft, not approved scope for online ordering. This audit retains the existing menu and local-selection pilot boundary.

The work started from `main` at `096c49dbf08fa73409c640d5fb3a4b1dce4dccdc`, after a successful fast-forward-only pull. Branch: `feature/stage-1-backend-security-verification`. Pre-existing local state-document edits and the untracked SRS were preserved.

## Evidence and method

- Production Supabase project: `zaqoota-storage` / `abgyyzuhsupcsvroxpfs`, reported `ACTIVE_HEALTHY`, PostgreSQL 17.6.1.166.
- Production origin supplied by the product owner: <https://zaqoota-app.vercel.app>.
- Inspected schema, composite foreign keys, RLS policies, table/column grants, function definitions and execution privileges, Storage configuration, and deployed `public-gallery-urls` source (version 2).
- Inspected security/performance/health advisors and grouped log sources/levels for the tools' default preceding 24-hour window. This was not a forensic review of every log entry.
- Executed read-only SQL probes with `SET LOCAL ROLE` and transaction-local JWT claims. Owner subject was selected from the existing membership, never written to the evidence. All probes end in rollback. No accounts were created or signed in through this technique.
- Exercised public HTTP endpoints with the browser-safe frontend key and HEAD requests for media. Gallery requests increment ordinary rate-limit counters. Browser visits generate the app's normal menu/item analytics. No restaurant records, assets, users, policies, schema, or function deployments were changed.
- Checked the deployed menu and dish deep link in a browser, including refresh. These were desktop checks, not physical-phone or full responsive acceptance testing.

Evidence files under `docs/stage-1/`:

| File | Contents |
|---|---|
| `backend-snapshot.json` | Table RLS, policies, table grants, columns/defaults, constraints/indexes, function bodies/privileges, bucket limits, deployed gallery source |
| `backend-additional-evidence.json` | Column grants, effective privilege checks, migration names/versions, aggregate fixture counts |
| `advisors.json` | Security, performance, and health advisory results |
| `rls-read-probes.sql` | Repeatable read-only role probes |
| `rls-read-results.json` | Aggregate results with no user subjects |
| `public-smoke-results.json` | Public API/media/deployment HTTP check results |

Snapshots are review evidence, **not executable migrations, a full schema dump, or a backup**. No keys, signed URLs, or Auth user records are included.

## Customer and owner journeys

| Journey | Observed implementation / boundary |
|---|---|
| QR entry | `/m/:public_code`, optional `?t=` table label, anonymous menu RPC |
| Browse and inspect | Categories/search/list-grid views; direct `/m/:code/item/:id` dialog; photo gallery and browser history |
| Optional 3D/AR | Photo-first UI and explicit 3D/AR controls; real device permissions/performance still require phone tests |
| Local selection | Per-restaurant browser storage, quantity controls and estimated total; no submission, payment, staff notification, or server order |
| Owner access | Supabase Auth session and restaurant membership; create/switch restaurants; edit categories, dishes, branding, promotions, publication |
| Photo save | Dish record, scoped image uploads, photo metadata, transactional cover reconciliation, authoritative refresh/retry |
| Model save | Authenticated browser upload to `models`, followed by `publish_dish_model`; current source does not match old notes saying direct upload is disabled |
| Sharing | QR encodes current origin; only `run.app` receives the specific temporary-domain warning. A stable custom domain is still a product decision |

## Verified backend inventory

All **12 public tables have RLS enabled**: `restaurants`, `restaurant_members`, `platform_admins`, `dining_tables`, `categories`, `menu_items`, `item_photos`, `model_jobs`, `models`, `menu_events`, `gallery_request_limits`, `promotions`. No public views/materialized views were returned by the inventory query. `platform_admins` and `gallery_request_limits` have no client RLS policies; denial is intentional for these internal records.

The database contains newer branding, dish-detail, archive, and promotion fields used by the frontend. Composite foreign keys bind categories, photos, models, active models, model jobs, and promotion-linked dishes to their restaurants. Path constraints scope posters/gallery/models to restaurant and dish IDs. Fourteen recorded migrations exist remotely, but the repository has no executable Supabase migration/configuration history.

| RPC | Verified authorization and behavior |
|---|---|
| `get_public_menu` | Anonymous/authenticated execution is intentional. Fixed empty search path, explicit customer fields, published restaurants only, available and non-archived dishes, active promotions with visible linked dishes, approved active models only |
| `create_restaurant` | Authenticated only; checks `auth.uid()`, inserts restaurant and owner membership in one transaction |
| `reconcile_dish_photos` | Authenticated member check; validates dish/paths/object existence, locks dish, preserves prior cover, validates complete gallery order, handles already-applied retry |
| `publish_dish_model` | Authenticated owner/staff membership, dish lock, scoped paths/extensions, object sizes/existence, version/retry handling; automatically marks the model approved |
| `review_model` | Authenticated restaurant member check; callable even though the frontend does not invoke it; any member can approve/reject |
| `log_event` | Public execution; restaurant must be published, table/item lookups are tenant-scoped; no function-level throttling observed |
| Helpers | `is_member` / `is_admin` use database membership/admin records and `auth.uid()`, not editable user metadata; fixed search paths |

`check_gallery_rate_limit` is not executable by anon/authenticated. `rls_auto_enable` is executable by both and raises an advisor warning; it returns `event_trigger`, so the warning alone is not proof of an exploitable normal RPC. Restrict helper grants in a reviewed migration.

| Bucket | Public | Server limit | Notes |
|---|---|---|---|
| `posters` | Yes | 5 MiB | JPG/PNG/WebP, authenticated tenant/dish-scoped writes |
| `item-photos` | No | 10 MiB | JPG/PNG/WebP, authenticated tenant/dish-scoped access; frontend accepts up to 5 MiB |
| `branding` | Yes | 2 MiB | JPG/PNG/WebP, tenant-scoped writes; frontend currently accepts up to 5 MiB |
| `models` | Yes | 50 MiB | Insert policy requires member, dish, and GLB/USDZ extension; no bucket MIME allowlist; current upload policy permits owner and staff |
| `menu-assets` | Yes | 50 MiB | No matching browser write policy observed; not an active upload target in the centralized path module |

`public-gallery-urls` is intentionally callable without a user JWT. It validates input, applies a database-backed rate limit, verifies published restaurant and available dish, checks photo path prefixes, and issues 900-second signed URLs for at most ten private gallery images. The archived-dish condition is missing (finding S1-01).

## Executed checks

| Check | Result / limitation |
|---|---|
| Anonymous direct protected-table reads | Empty rows for seven tables; promotions explicitly denied by grants (HTTP 401 with SQLSTATE 42501), as intended |
| Published menu / unknown code | Published menu returns 4 categories, 4 dishes, 1 promotion; unknown code returns null |
| Owner RLS read simulation | 1 membership, 1 visible restaurant, 4 items; zero foreign items/photos/models/promotions or foreign Storage objects |
| Authenticated non-member simulation | Zero restaurants/memberships/items/photos/models/promotions/events/Storage objects |
| Private gallery | Two signed images accessible; direct public-object URL denied (HTTP 400); CORS and invalid-input handling pass |
| Public cover | HEAD request succeeds |
| Deployment HTTP | Menu, dish deep link, login, recovery paths return HTTP 200 and the SPA shell |
| Deployment browser | Real menu renders on direct visit and after reload; dish deep link renders after reload with three photo positions (cover plus two gallery photos) |
| Unauthenticated owner route | `/owner` renders the owner sign-in form; no dashboard data displayed |
| TypeScript | Passed (`tsc --noEmit`) |
| Existing regression suite | 11 files / 64 tests passed |
| Production build | Passed; existing large JS chunk warning (~1.80 MB before gzip) remains |

The database currently has two published restaurants, one membership, zero draft restaurants, zero archived dishes, and zero unavailable dishes. Therefore draft/archived/unavailable exclusion was inspected in SQL/source, **not dynamically proven with those fixtures**. One existing owner plus a synthetic non-member is not equivalent to two real tenant accounts and authenticated HTTP mutation tests. Protected write isolation remains unverified dynamically.

## Findings and separate follow-up branches

Priorities describe pilot work; each actual fix should start from latest `main` on its own `fix/` branch. This audit branch changes documentation/tooling only.

| ID / priority | Evidence and impact | Required acceptance / suggested branch |
|---|---|---|
| **S1-01 / P0** Archived gallery disclosure | Gallery Edge Function checks `is_available` but not `is_archived`. An available archived dish's UUID can still obtain signed photos under a published menu, although the menu RPC hides it. Static finding; no archived live fixture exists | Add archive filtering and staging tests for archived/unavailable/draft/cross-tenant requests. `fix/gallery-archive-visibility` |
| **S1-02 / P0 decision** Model trust boundary | Browser uploads go directly to a public bucket; RPC checks names/size, not GLB/USDZ contents, and approves immediately for owner/staff. Old state claims a separate validation pipeline exists, but neither current source nor inspected function implements it | Decide who may approve models; validate file content in a trusted pipeline or explicitly constrain the pilot to reviewed operator uploads. Test malformed/oversize/cross-tenant assets in staging. `fix/model-publication-validation` |
| **S1-03 / P0 decision** Public media lifetime | Posters/branding/models have public buckets. Unpublishing/archive hides menu records but cannot revoke known public media URLs; newly uploaded bytes are public before database publication | Product owner must accept public asset lifetime or require private staging/signed delivery. Do not make all galleries public using the historical state SQL. `fix/published-media-access` if confidentiality is required |
| **S1-04 / P0 if cart retained** Stale local selection | `getLocalCart` restores name/price snapshots; `loadMenu` never reconciles them with the fresh published items | Remove/flag unavailable/deleted items and refresh current prices with a clear notice; retain local-preview wording. `fix/local-selection-reconciliation` |
| **S1-05 / P1** Branding upload mismatch | Shared image validator allows 5 MiB; branding bucket allows 2 MiB | Make UI/validation and backend agree, testing boundary sizes. `fix/branding-upload-limit` |
| **S1-06 / P1** Analytics table context | QR UI accepts free-form labels such as `4`; `log_event.p_table` is UUID. A table QR can make analytics RPCs fail, and errors are ignored | Map labels to managed table IDs or send a validated label separately; verify the intended event is recorded. `fix/table-context-analytics` |
| **S1-07 / P1** Privileged helper grants | Advisors flag publicly callable definer functions, including internal `rls_auto_enable`; some application RPCs intentionally need elevated execution | Review each grant, retain intentional public menu/event APIs, restrict internal functions, rerun advisors. `fix/backend-helper-execute-grants` |
| **S1-08 / P1** Password protection | Advisor reports leaked-password protection disabled; actual Auth URL/SMTP/recovery configuration was not available through inspected tools | Enable protection if available and verify signup/confirmation/reset with test accounts and allowed redirects. `fix/auth-production-hardening` |
| **S1-09 / P1** Analytics privacy/abuse | Public event RPC has no observed throttle; gallery hashes IP with SHA-256 without a salt; retention for events/counters not established | Define retention/access and trustworthy rate-limit identity; verify scheduled cleanup and abuse bounds. `fix/analytics-retention-rate-limits` |
| **S1-10 / P1** Reproducible backend absent | Remote migration history is present; no local Supabase migrations/configuration/function deployment source | Recover reviewed migrations/baseline and staging fixtures; test clean restore/rollback before production changes. `fix/backend-migration-baseline` |
| **S1-11 / P1** Stable QR identity/domain | QR generation uses current origin; authenticated role can update `restaurants.public_code`; no immutable-code trigger observed | Confirm durable production/custom domain; restrict public-code changes if immutable links are required; verify printed QR samples. `fix/stable-qr-identity` |

Performance advisors additionally report eight uncovered foreign-key indexes, one duplicate index pair on `menu_items`, and two unused indexes. Do not drop indexes solely because a small pilot has not used them; review dependency and query evidence on a separate performance branch. Health advisor returned no findings. Advisor WARN/INFO levels are not an automatic verdict on application exploitability.

Advisor remediation references: [definer functions callable by anonymous users](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [signed-in definer execution](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [internal tables with no RLS policy](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection), [unindexed foreign keys](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys), [duplicate indexes](https://supabase.com/docs/guides/database/database-linter?lint=0009_duplicate_index).

## Stage 1 exit checklist

- [x] Read SRS/state, map customer/owner flows, inventory actual backend contracts.
- [x] Inspect RLS, table/column grants, definer functions, Storage policies and gallery source.
- [x] Run anonymous public API/private-media checks and owner/non-member read simulations.
- [x] Confirm Vercel menu and dish direct navigation and refresh on desktop.
- [x] Record risk register, reproducible read probes, and priority follow-ups.
- [ ] Resolve P0 visibility/model/media decisions; no pilot security sign-off yet.
- [ ] Establish a staging project or approved disposable fixtures: two real owner accounts, two restaurants, draft/archived/unavailable dishes, photos/models.
- [ ] Verify authenticated CRUD/upload/publication and attempted cross-tenant INSERT/UPDATE/DELETE, forged paths, membership changes, and protected RPCs over HTTP. Avoid testing writes against real production menu records.
- [ ] Verify draft/archived/unavailable public RPC/gallery responses dynamically; test RPC rollback and upload retry with staging failures.
- [ ] Test signup confirmation/password recovery and Auth redirect/SMTP settings with test accounts.
- [ ] Run real Android Chrome and iPhone Safari QR/AR, unsupported/permission-denied/weak-network paths, and older-device compatibility.
- [ ] Confirm durable domain before printing, privacy/retention, and restore/rollback runbook.

Supabase's [TLS change notice](https://supabase.com/changelog/cbc-tls-ciphers-deprecated) schedules removal of older TLS 1.2 CBC suites no earlier than 10 November 2026; repeat older-device checks after rollout. The [CLI v3 change](https://supabase.com/changelog/supabase-cli-v3) changes remote targeting/confirmation; discover commands with installed-version help before recovering migrations. [Storage documentation](https://supabase.com/docs/guides/storage/buckets/fundamentals) explains public/private delivery boundaries; [database function documentation](https://supabase.com/docs/guides/database/functions) covers execution privileges and definer security.

## Re-run the public smoke checks

With the existing ignored frontend environment configuration and installed dependencies:

```sh
node scripts/stage-1-smoke.mjs 6182f307 https://zaqoota-app.vercel.app
```

This performs public reads and normal gallery requests, never uploads or edits menus. It does not prove RLS writes, absence of all vulnerabilities, browser rendering, phone AR, or backups. For the separate SQL probes, use a privileged connection and review the fixture selection first; do not add privileged credentials to the frontend.
