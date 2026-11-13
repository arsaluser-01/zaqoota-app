# Admin Portal Phase 2 — review and rollout evidence

Date: 12 November 2026. Production is unchanged. This branch is stacked on `feature/admin-portal-foundation` (draft PR #38), not ready to merge independently.

## What is implemented

- Existing Supabase Auth and `platform_admins` membership, enforced AAL2/MFA on every operator report and command. Ordinary restaurant members retain their existing owner controls and cannot execute billing commands.
- Immutable published package versions: Basic Rs 1,990 / setup Rs 3,500 / 40 dishes / 0 AR; AR Starter Rs 2,990 / setup Rs 6,500 / 80 / 5; AR Premium Rs 4,490 / setup Rs 11,500 / 150 / 15. Standard approved model production Rs 3,000 separately; photography is an explicit quote. Optional setup is never added automatically.
- Package assignment, contract start at midnight Pakistan time, custom limits, renewal charges and history. Existing agreement start remains immutable. Paid plan changes wait until expiry; no automatic proration. An unpaid renewal must be settled or voided before changing the agreement.
- **Record receipt does not verify payment.** A separate operator action with a reason verifies and allocates it. Partial payment cannot activate service; simultaneous/duplicate verification cannot extend a renewal twice. Excess remains unallocated credit. Corrections to allocated money/refunds require a separately reviewed compensating workflow; this version cannot erase posted financial history.
- Server-calculated calendar renewal periods. End-of-month anchors clamp for February and recover in later months. A late renewal restarts the anchor from the new charge start; no backdated automatic debt collection.
- Database caps on active, nonarchived dishes and selected approved AR models with `ar_enabled`. Explicit dish/AR selection supports a downgrade without deleting content. Transaction-level locking prevents concurrent activation bypasses. This deliberately serializes short menu/billing writes across the initial 3–5 restaurants, not reads or event ingestion; revisit for larger scale.
- Full suspension hides the public menu and blocks new media authorization; AR-only suspension preserves menu/photos. Restore honors paid dates and never grants a free extension. QR codes, publication flags and files remain intact. Already downloaded assets and previously issued signed links cannot be revoked immediately; links expire under the existing short TTL.
- Append-only command identities, charge application markers, void markers and audit history. The UI shows the latest 100 charges, receipts and audit records; full history remains in the database. No payment gateway, invoices, automated reminders, ordering or new recurring service is added.

## Cutover and dependencies

1. Recovery PR #36 remains independent; configure and verify an approved production backup destination/credentials before live billing rollout. Source tools alone are not a working offsite backup.
2. Review and coordinate PR #34 analytics and stacked PR #35 media first. Phase 2 explicitly requires `admit_traffic_media(text,uuid,text,text,uuid)` from #35. Do not apply Phase 2 against the old production media handler.
3. Foundation migration `20261112161559_admin_portal_foundation.sql` precedes `20261112172019_admin_subscriptions.sql`. The hosted staging project has the same migration contents applied by name with its own generated hosted version numbers. Do not repair/reset production migration history or blindly run `db push` against its unreconciled 22-migration history.
4. The Phase 2 migration preserves existing unassigned restaurants in a private legacy-access snapshot. They keep their working menu/AR until an operator deliberately assigns an agreement. **Assigning a package immediately moves that restaurant to paid entitlement rules**, initially pending until a verified payment. Plan and communicate that restaurant-by-restaurant cutover; never bulk assign accidentally.
5. New unassigned restaurants cannot publish/activate dishes. Operators can configure a pending agreement and verify the first payment before publication. Price versions and charge snapshots preserve historical agreements.
6. These migrations are transactional. A failed migration leaves no partial DDL. After successful application, rolling back the UI is safe while keeping financial tables/audit. Do not drop the billing schema or undo verified payments. A backend rollback needs a reviewed forward migration restoring prior public wrappers from the captured definitions while preserving billing/history and a backed-up pre-cutover access decision; it would relax enforcement and requires explicit approval.

## Test evidence

Application: 166 Vitest tests pass, TypeScript passes, production Vite build passes with isolated staging public configuration and output credential scan. Existing large-bundle warning remains; no unrelated performance rewrite was made.

Disposable local Supabase: real Auth TOTP; AAL1/ordinary-owner denial; operator revocation; exact versioned prices; recorded/partial payment does not activate; concurrent duplicate and excess payments apply one renewal; immutable history/idempotency conflict; Basic strips AR and rejects direct REST AR activation; concurrent dish cap and unarchive bypass; custom AR cap; full/AR-only suspension and restoration; expiry; leap-year renewal; separate services; cross-tenant writes denied; owner editing/analytics and legacy menu preserved. Reproducible runner: `scripts/admin/local-subscriptions.mjs` with local-only fixture guards. Its eight groups contain multiple assertions.

Hosted **isolated** staging `xhmjsqpegnmexqasjuvr`: both complete migrations applied successfully from their source files. Synthetic owners/restaurant only. `scripts/admin/staging-subscriptions.mjs` confirms real hosted MFA, record-versus-verify, partial/concurrent/overpayments, one renewal application, ordinary owner denial, direct quota bypass, cross-tenant writes, owner editing/analytics, event replay, private model upload and byte-exact signed download through the actual deployed media Edge Function, full/AR-only suspension and restore. Separate expired-agreement pass confirms public menu/model denial and restore cannot extend service. Transaction rollback restored prior access; synthetic agreement dates were restored after the test.

Browser: local app against disposable local Supabase; actual sign-in + TOTP, backend restaurant reports, successful audited package update, package form and history in light/dark themes, 390px responsive form. This is desktop browser testing, **not physical Android placement or iPhone Quick Look**. No production UI was changed.

Hosted security advisor: private RLS/no-policy tables intentionally deny direct access; SECURITY DEFINER RPC warnings are expected and checked through ownership/MFA tests. Do not add broad table policies to remove them. Leaked-password protection remains disabled in the pre-existing Auth configuration; no provider settings were changed. See [RLS advisor](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [RPC advisor](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), and [password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

Local evidence is stored in ignored `.model-artifacts/recovery-rehearsal-final-20261112/phase2-evidence.json`, `.model-artifacts/admin-phase2-hosted-20261112/{main,expiry,revoked}-results.json`, and `.model-artifacts/publication-phase2-20261112/`. Private fixture credentials and TOTP seeds are not committed. The temporary staging and local operator assignments were removed after acceptance. Synthetic test records remain isolated for review; real restaurant data was not used.

## Publication safety

Actual GitHub CI only installs dependencies, type-checks, tests and builds (no deployment or secret-writing step). PR #36 adds a test-only backup workflow, not a scheduled backup. No privileged credentials are part of these source changes.

Vercel tracks all unassigned preview branches and currently shares production Supabase URL/public anon key with Preview. Thus old previews are **not isolated**. Exact Vercel `git.deploymentEnabled=false` entries on recovery, foundation and Phase 2 branches stop their automatic deployments. A second build guard rejects production Supabase in previews and privileged `VITE_` credentials/output. Actual Vercel deployments after the guarded recovery/foundation pushes showed only the earlier previews (latest 87aa8d7); no new guarded-commit deployment appeared. This does not remove or fix old previews.

Cloudflare Git project production branch is `production`; custom preview inclusion is `main` only. The three review branches are excluded. The separately uploaded staging project has no Git push trigger. No host setting, domain, DNS or billing was changed.

Safe procedure: retain exact branch blocks → run checks with staging-only public config → push only reviewed source/commits → open draft PRs → inspect deployment statuses. Do not use alternate branch names, deployment hooks, `--prod`, dashboard redeploy, or manually upload these builds without review. User now permits branch previews, but **enable them only after staging-only preview variables and output are verified**. Do not infer that permission permits production Supabase access or a production deployment.

Merging to `main` triggers Vercel production and Cloudflare's `main` preview; therefore even a source-only merge needs an explicit approved deployment window or a separately approved temporary deployment pause. No PR is merged here.

## Approvals before rollout

- Approve staged review/merge order (#34 → #35, #38 → Phase 2; independent #36/#37), with the associated hosting-trigger behavior explicitly controlled. Draft publication is not rollout approval.
- Approve isolated preview variable scoping and any later removal of the exact branch block. Only public staging keys belong in the browser; no service-role or backup credential.
- Configure backup destination/credentials and encryption-key recovery; verify production-source recovery/offsite retrieval before declaring live disaster recovery ready. R2 activation, email/domain/DNS or paid services require their own approval.
- Explicitly approve production backend migrations/Edge Functions and MFA operator bootstrap after backup and hosted review. No production Auth settings, customer entitlements or security policies were changed by this work.
- Approve the first restaurant's agreement, date, limits and payment verification/cutover. Confirm physical Android placement/exit/relaunch/failure and iPhone Quick Look where available; current tests do not establish those device outcomes.

New recurring infrastructure introduced by this change: **Rs 0**. Existing hosting/Supabase/email/backup eligibility and capacity still apply.
