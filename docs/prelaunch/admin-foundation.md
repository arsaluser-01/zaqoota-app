# Internal portal foundation — source only

Branch: feature/admin-portal-foundation, based on main 35f5613. No hosted migration, operator bootstrap, plan assignment, enforcement, billing action, merge or deployment is activated.

`/admin` is separate from `/owner`, lazy-loaded and uses the existing Supabase client and theme toggle. Ordinary users receive an access-denied view; assigned operators must complete TOTP MFA before restaurant RPCs can return data. The portal supports search, 25-row pagination, read-only restaurant/account details, existing financial history and versioned package rates. Loading, empty, retry and access-revocation states are included. No payment or suspension buttons are exposed in this foundation.

## Database

Prepared migration strengthens the existing is_admin() helper to require current platform_admins membership AND JWT AAL2, covering existing RLS/analytics admin bypasses. Owner is_member() behavior is unchanged. get_operator_access() reveals only the caller's own membership/MFA readiness at AAL1 so an assigned operator can enroll; it does not return restaurant data. Read-only operator RPCs enforce AAL2 internally with explicit EXECUTE grants. No frontend metadata claim or service key grants authority.

Private RLS/default-deny tables: plan_versions, restaurant_subscriptions, charges, manual_payments, payment_allocations and operator_audit. Published package versions and posted charge/payment records are immutable. Audit is append-only for ordinary operations and records registry membership changes, plans, subscriptions, charges, payments and allocations. Trusted database administrators can disable triggers; this is not a tamper-proof external ledger. Same-restaurant composite FKs and locked parent budgets prevent cross-tenant allocations/over-allocation. No write RPCs exist yet; later billing/renewal work must validate receipt posting, full settlement, calendar dates and idempotent entitlement changes transactionally.

Package v1 prices in integer paisa: Basic199000/40 dishes/0 AR; AR Starter299000/80/5; AR Premium449000/150/15. Optional setup350000/650000/1150000 and standard-model creation300000 are stored on each immutable package version, separately from monthly charges. Photography is independently quoted. Feature JSON defaults ordering off; custom dish/AR limits are nullable operator-controlled overrides. Historical charge price snapshots prevent future rate changes rewriting agreements.

Existing restaurants remain unassigned. Counters show available, unarchived dishes and approved selected models; this foundation does NOT introduce ar_enabled, activate quota enforcement, suspend existing menus or reinterpret model_quota_monthly as an entitlement. Backend entitlement enforcement, custom pricing approval flows, renewals, reversals and suspension remain later focused PRs. Owner updates, menu/AR delivery and analytics must be regression tested in their existing flows before any approved production cutover.

## Local verification

153 application tests, TypeScript and production build pass with installed workspace dependencies. Admin module is a separate ~12KB chunk. Existing public bundle-size warning remains.

`scripts/admin/local-security.mjs <local-target-status.json> <recovery-fixture-directory>` runs only against 127.0.0.1:57321 and the exact disposable target container. It uses synthetic owners from the recovery rehearsal. Tests prove ordinary-owner denial, AAL1 operator denial on both new RPCs and existing analytics bypass, real local Auth TOTP challenge/AAL2 success, immediate registry revocation, exact versioned rates, private table denial, plan/audit immutability, tenant-scoped allocations and concurrent over-allocation prevention. TOTP test secrets/status files stay in ignored private artifacts, never Git.

Local Supabase TOTP enrollment AND verification must be enabled in its disposable config. No hosted Auth setting was changed. The test temporarily creates/removes only the synthetic operator membership. To visually inspect after revocation testing, explicitly bootstrap the fixture locally; do not run that step on a hosted project.

## Release gates

Do not blindly db push the unreconciled production migration directory. Review this explicit migration against the tested source schema. Bootstrap an operator UUID only with separate user approval; configure TOTP in the target and retain a controlled operator recovery process. No default operator or self-signup path is added. Existing source-only PR34/35 and backup readiness have their own coordinated release gates; this branch does not merge them.

No deployment is authorized. Existing Git-connected hosts can automatically publish branch previews when pushed: prevent that before publishing this branch or obtain explicit preview approval. Creating a source PR does not authorize production rollout. Billing/R2/DNS changes remain excluded.
