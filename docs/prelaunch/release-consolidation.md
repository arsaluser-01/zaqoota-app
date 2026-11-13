# Consolidated release gate — 13 November 2026

This is the current release procedure for draft PRs #34–42. No PR merge, production migration, production deployment, production setting, DNS, billing or access change is authorized by this document. Branding, domains and SMTP are deferred and were not worked on. Reuse #36 for recovery and #41 for the redesign; do not create another overlapping integration PR.

## Exact source dependencies and readiness

| PR | Dependency | Readiness / activation consequence |
|---|---|---|
| 34 analytics protection | main | Existing hosted staging security evidence passed. New SQL + public-traffic function + matching traffic-session client must ship together. |
| 35 shared-IP media | 34 (stacked branch) | Existing hosted replay/shared-IP/tenant tests passed. Both media functions require the new traffic-session client; old advertised frontends must be updated before strict enforcement. |
| 36 recovery | main, independent | Inactive tools/docs; only automatic workflow is synthetic CI. New scheduler is an example outside workflow discovery. Merge does not activate backups. |
| 37 legacy-file protection | main, independent | Inactive review/protection tooling. Merge does not remove assets or change Storage. Public legacy GLBs remain a separate release/security gate. |
| 38 Admin foundation | main; runtime after 35 | Existing operator registry/Auth + server MFA checks; versioned plan seed. Migration enables admin structures but does not grant the founder production access. |
| 39 subscriptions | 38; SQL also requires 35 | Existing tenant/quota/payment/suspension tests pass. Coordinated migration/runtime; existing restaurants captured for legacy access. New unassigned restaurants cannot activate dishes. |
| 40 navigation | 39 | Source-only Admin navigation; no migration. |
| 41 operations + redesigned UI | 40; reporting SQL after 39 | Current staging redesign; no new backend change in redesign. Existing reporting migration required. |
| 42 MFA password recovery | main, runtime independent | Source-only security-preserving recovery flow. Keep aligned deployment guards during merge. |

Review recorded exact heads and rehearsal output in the current workspace sprint report before approving; do not approve a moving branch generically. Preserve ordinary merge ancestry for stacked PRs: after merging each prerequisite, retarget its child to main and re-review its reduced diff. Do not squash the parent while retaining child ancestry without an explicit reviewed restack. No force push is needed. Source rehearsal order: **36 → 37 → 34 → 35 → 38 → 39 → 40 → 41 → 42**.

## Production-build hold — prepare now, activate only with approval

Review branches remain explicitly disabled in Vercel source configuration. Cloudflare Git production branch is `production`; custom Preview inclusion is only `main`. Vercel main merges can deploy production and Cloudflare main merges can build a preview. Therefore source-only does NOT mean safe to merge before a hold.

1. With separate founder approval, pause automatic Vercel production Git deployments and Cloudflare production-branch automatic builds using their existing project controls. Pause main-preview builds during source consolidation too. Record screenshots, exact previous values and current successful deployment IDs. Keep current sites serving. Do not disconnect Git, alter domains, change environment values or broaden preview branches.
2. Verify the hold against the actual project settings before the first merge. Existing review-branch `deploymentEnabled:false` entries alone are not a main/production hold. No live hold was activated during this sprint.
3. Preserve pre-release frontend artifacts, all three Edge function bodies/config and current SQL function definitions. Record main/production heads. Refresh/verify an encrypted off-site release snapshot during the approved quiet edit window. Keep the existing USB key and verify the appropriate recovery key for the chosen capture.
4. Merge only approved exact PR heads in the order above, retargeting stacked children and checking CI each time. Assemble the exact combined tree with isolated staging public variables; scan browser output for production references and privileged keys. Do not promote the responsive test harness into a production artifact.
5. Leave holds active until the coordinated backend/frontend release below is separately approved. Reactivate only the approved target after acceptance; Vercel remains a compatible fallback, not an unreviewed automatic promotion.

## Migration manifest and reconciliation

Known main baselines are 20261107211332_private_model_delivery, 20261107213843_immutable_restaurant_public_codes and 20261111012254_owner_analytics. Production has 22 hosted history records, while staging starts from an independent current-schema baseline. Preserve the encrypted archived history and compare actual definitions/content hashes. Do not reset, repair, re-run all files, falsely mark history or use a blind db push. Hosted staging's reporting version 20261113043911 corresponds to source 20261113042317, with documented identical source hash.

Apply ONLY individually approved new SQL in this exact dependency order after schema comparison:

1. `20261112103744_traffic_ingestion.sql` (#34).
2. `20261112104646_media_authorization_fairness.sql` (#35).
3. `20261112161559_admin_portal_foundation.sql` (#38).
4. `20261112172019_admin_subscriptions.sql` (#39).
5. `20261113042317_admin_operations_reporting.sql` (#41).

Each reviewed migration is transactional; stop on the first failure, do not continue a partially verified release. Production-history reconciliation is a provenance/schema comparison, not permission to rewrite hosted records. No migration was added for the UI redesign or scheduler.

## Coordinated runtime cutover and fallback

The compatible set comprises the combined customer client (`public-traffic` session/event protocol), `public-traffic`, `public-model-urls`, `public-gallery-urls`, their shared handlers, and the SQL manifest above. Pin the npm Supabase client dependency already used by the functions. Server-only `ZAQOOTA_TRAFFIC_SECRET` and verified `ZAQOOTA_TRUSTED_IP_HEADER` are separate configuration approvals. Verify the gateway-overwritten header using hosted staging evidence; never trust a client-provided UUID/header as an IP identity. `verify_jwt=false` on public endpoints is intentional with server admission/signature/validation, not permission to expose service keys.

Prepare both Vercel and Cloudflare with the compatible frontend before strict media activation. The older Cloudflare production frontend lacks the new protocol; do not keep advertising it against strict functions. Use an approved maintenance/cutover window and promote the reviewed frontend/functions in one controlled operation, checking the new endpoints immediately. Old analytics may stop during logger restriction, but do not restore anonymous direct ingestion merely to avoid a telemetry gap. Do not enable the new Admin UI against missing reporting/billing RPCs.

After applying the five SQL files and matching function/config set, approve a specific production operator bootstrap and personally verify MFA. Assign the first real agreement only after separately approving package version, dates, amounts and limits. Payment recording must remain unverified until an authorized operator explicitly verifies; no auto-renewal from receipt entry. Source merge approval does not grant production operator access or financial actions.

Rollback before promotion: keep the current compatible site/function set serving and investigate. Failed transactional SQL leaves no partial migration. After successful migration, prefer approved forward corrections; keep new private schemas/counters/billing/audit history. UI-only Admin regressions can revert to the prior combined Admin UI with reporting RPCs inert. A public-media rollback needs a compatible frontend AND handler pair plus reviewed function/SQL definitions; frontend-only rollback does not undo enforcement. Do not drop financial tables, undo verified receipts, overwrite production with an old backup, make a private bucket public or silently restore anonymous analytics writers. Legacy public asset removal has a separate private-copy/hash/usage inventory and its own approval; never combine it with a merge.

## Acceptance and held-back functionality

Before paying onboarding: QR menu direct open/refresh; categorized dishes and real prices/photos; owner login/edit/publish and tenant denial; owner analytics and rate/drop behavior; operator AAL1/ordinary-owner denial and AAL2 access; search/filter/back/refresh/deep-link error; receipt entry versus explicit verification; custom limits and concurrent quota bypass denial; suspension/restoration and paid expiry; private signed model download and expired-link retry. Verify a real Android on the final release candidate: inline→placement→exit/relaunch, denied permission→recovery. Verify iPhone Quick Look before offering iPhone AR. Prior Android success is user-reported on the older prelaunch URL, not independent acceptance of this build.

Hold back: production scheduler until credential/key-custody/monitor-first-run approval; destructive retention/lifecycle; legacy asset removal without individual approval; unverified iPhone AR claims; custom payment gateways/ordering/new features. Existing email/domain decisions remain deferred without modifying them; founder must accept or resolve external-auth-email readiness before paid onboarding.

Approval scopes are separate: **hosting hold**, **exact source merges**, **five live migrations**, **three Edge functions/server configuration + compatible frontend promotion**, **production operator bootstrap/first agreement**, **public-file removal**, **backup credentials/monitor/cadence activation**. DNS, brand, SMTP and billing upgrades remain excluded. No automatic production action is included in the rehearsal.
