# Coordinated production release — approved scope, now executed

Founder explicitly approved this exact scope and separate official CLI authentication. It was executed November14; see [verified result](PRODUCTION_RELEASE_RESULT.md). Preserve the hashes and boundaries below as the reviewed authorization reference. Historical proposal wording is not a new request and does not authorize repeating the rollout.

## Smallest coordinated request

Approve **one controlled release window** for Supabase project `abgyyzuhsupcsvroxpfs` and the two existing `zaqoota-app` frontend projects, using frozen main **`93db1a96f19299166d65208a110f16e446d99558`**?

Scope: the five exact SQL candidates below, the three matching Edge functions, their minimum server configuration, and manual promotion of a compatible frontend to **Cloudflare Pages and Vercel**. This is one coordinated technical release because strict media authorization cannot safely be switched while an advertised fallback still serves an old client without visitor sessions. Keep automatic deployment holds active throughout.

It is not approval for paid-restaurant onboarding, operator creation, package assignment, payment verification, suspension, Auth settings, domains/SMTP, asset deletion or backup scheduling. At the historical proposal checkpoint these release actions were unexecuted; the authorized November14 technical scope was subsequently completed. This paragraph is not current deployment status or approval to repeat it.

## Mandatory preflight / stop gates

1. Recheck exact main/CI, both holds and serving IDs, candidate hashes, production catalog/history and function versions. Archive existing definitions/configuration in protected storage. Abort on unexplained drift. No new source merges are part of this window.
2. Use the verified November 14 R2 recovery point and existing key custody as the rollback reference. No new export, credential issuance, key change or old-backup deletion is implied. If material source changes or a delayed window make that snapshot unsuitable, stop and obtain a separate refresh approval.
3. The hosted new-session request + exact old-production media bundles passed isolated staging on November14; GLB and gallery downloads passed and temporary aliases were removed. This is a boundary contract check, not physical AR or a promoted-browser test. Recheck only if source/configuration drifts. Confirm current five-candidate source equals tested staging definitions and replay-safe prerequisites; do not rebuild completed features.
4. Prepare immutable candidate frontend artifacts from frozen main and correct public production configuration; scan for privileged/browser secrets and staging leakage. Retain the old artifacts and function definitions. A clean frozen Node26.13.1/Bun1.4.4 production build and browser-safety scan passed. Actual provider build/promotion is still a checkpoint; do not silently change runtime settings if it fails.
5. Recheck existing 22-entry production migration provenance. Preserve all entries; map the historical operations by actual definitions. Do not reset, repair/rewrite history, blindly run db push, or replay the three old Git baselines or a staging baseline. The five new operations must be logged honestly under actual hosted versions.
6. Agree a short quiet cutover window and stale-tab refresh/retry handling. Migration 1 retires old direct analytics writers, so legacy analytics can have a brief cutover gap. Do not promise atomic updates to open customer tabs.

If these gates cannot pass within the approved scope, stop; this request is not permission to make additional fixes or weaken controls.

## Exact SQL order

Run each reviewed file transactionally, one at a time, verify definitions/grants after each, and stop at the first failure. Earlier successful transactions are not undone by a later failure.

| Order | File | Canonical LF SHA-256 |
|---|---|---|
| 1 | `20261112103744_traffic_ingestion.sql` | `b357e1c1c18bdeb0cbb692b0871bab2234b71f9ebcdd9beb98f87645254a24c6` |
| 2 | `20261112104646_media_authorization_fairness.sql` | `21cbc78af16d5516c16c20c0b1ca22e5bb3cecd235924e0cd3c966016199e823` |
| 3 | `20261112161559_admin_portal_foundation.sql` | `5e3ac00009fd9ffa9f1b91d3f3c65d012783afd47890a327255d506009369c77` |
| 4 | `20261112172019_admin_subscriptions.sql` | `31140fa5008097a6217cd2ae8c969eef8a8d05a9d75f7e6b8c18d1dd0163b008` |
| 5 | `20261113042317_admin_operations_reporting.sql` | `e3e1765a2208c7691f31b1b3188a301c5833cabf0d32e1a6638b646ff9d99ba8` |

Dependency chain: traffic → media admission; foundation → subscriptions; subscriptions also requires media admission; reporting requires the billing foundation/subscription objects. Confirm existing pg_cron and related extensions rather than reinstalling/resetting them.

Disclose the only new scheduled maintenance side effect: migration 1 installs **`zaqoota-traffic-maintenance`, minute 17 hourly**, pruning only newly introduced ephemeral traffic sessions/counters/receipts. This is not a backup job or a replacement of the existing analytics-retention policy. No production backup schedule is authorized.

## Three Edge functions and frontend order

Use only the frozen source and its shared modules, recorded in [portable preflight evidence](evidence/2026-11-14-preflight.json):
1. **public-traffic** — after SQL/configuration, validate session issuance, tenant/IP binding, valid event recording, replay rejection and failure handling.
2. **public-model-urls** — strict model signing; activate only after both advertised frontends are session-compatible.
3. **public-gallery-urls** — matching strict gallery signing under the same readiness gate.

The public functions intentionally have `verify_jwt=false` so diners need no account; authorization is explicit visitor-session validation, publication/tenant/path/approval checks and service-only database admission. Do not deploy staging/debug/fixture functions.

Minimum server configuration, never VITE/browser variables:
- Existing managed production SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY runtime values; do not reset/rotate database or application credentials.
- A new high-entropy **ZAQOOTA_TRAFFIC_SECRET** of at least 32 characters, protected and consistent for all three functions. This is not the backup encryption key.
- **ZAQOOTA_TRUSTED_IP_HEADER=cf-connecting-ip** only if the production gateway overwrite/forged-header tests confirm the tested staging behavior. Fail closed otherwise; do not substitute an arbitrary forwarding header.

Release sequence after SQL:
A. Configure server-only values and deploy **public-traffic**, then run bounded approved normal test requests. Confirm production ingress behavior before proceeding.
B. Manually deploy/promote the frozen compatible frontend to Cloudflare `zaqoota-app` with production public URL/key. Verify rendered menu, deep dish, QR refresh and owner routes while old media handlers remain temporarily in place.
C. Manually deploy the same compatible source to Vercel `arsaluser01-6925/zaqoota-app` as fallback; verify its actual build and rendered behavior. Do not activate strict media if this fallback is still incompatible.
D. Deploy **public-model-urls**, then **public-gallery-urls**, with all shared dependencies. Test both hosts' private model/gallery delivery, expiry recovery and per-session/shared-IP behavior.
E. Record all actual deployment IDs, source/artifact hashes, function versions and SQL versions. Keep both automatic-build holds. Do not advance a production Git branch or restore automatic deployments implicitly.

This proposed scope includes a small number of normal menu/session/event/media verification requests. They can add labelled test analytics and ephemeral rate counters; do not modify real menu content, perform financial transactions, create arbitrary production tenants, or delete test events afterward.

## Subscription safeguards

- Immediately verify migration 4's legacy-access snapshot includes **every restaurant existing at cutover** (last verified backup contained three), preserving their published menus and AR. Existing dishes gain ar_enabled=true; no existing dish/model is disabled merely to fit a plan.
- Existing restaurants remain under legacy access until deliberate assignment. Newly unassigned restaurants cannot publish for free. Verify effective read-only entitlement results without assigning anyone a plan.
- No production operator is created by the migration. Registry access plus AAL2 remains mandatory; ordinary owners/AAL1 must be denied Admin data. Positive live operator access requires a separate named bootstrap approval and founder MFA setup.
- Do not create agreements, renewals or charges, record/verify payments, set custom limits, suspend or restore a real restaurant during release tests. Recording a payment must never count as verification automatically.
- Preserve historical plan prices and audit trails. First real restaurant assignment/onboarding requires its own plan/date/limit/payment review after the technical release passes.

Auth/domain/SMTP settings stay unchanged. The read-only callback inspection confirmed Cloudflare `/reset-password` already exists; Cloudflare `/owner` confirmation callback is not listed. New Cloudflare owner signup/confirmation, email deliverability and onboarding therefore remain gated for a separate exact callback/provider decision. Do not silently add callbacks or treat the technical release as commercial-launch acceptance.

The Vercel dashboard currently identifies the account as **Hobby**. [Vercel's published plan restriction](https://vercel.com/docs/plans/hobby) permits personal, non-commercial use. This scope is technical cutover/verification only; it does not approve serving paying restaurants on Vercel Hobby or purchasing Pro. A commercially eligible fallback/hosting decision remains necessary before paid onboarding. Preserve the existing deployment; do not silently change billing or remove a host.

## Acceptance and rollback conditions

After each phase check both hosts: real menu/prices/photos and deep-link refresh; owner sign-in and own-data/foreign-data isolation; restaurant analytics/replay/drop behavior; private model/gallery URLs and expired-link recovery. Test ordinary-owner Admin denial; use prior isolated AAL2/billing/quota/concurrency/suspension evidence for privileged positives rather than mutating production billing.

Founder must test the **final** deployed URL on Android: inline 3D → physical table placement, scale, exit/relaunch and permission-denial recovery. iPhone Quick Look remains unverified until a physical test where offered. An earlier user-reported Cloudflare success is not proof for the final release. No ordering/POS/payment-gateway capability is implied.

Stop on tenant leakage, secret exposure, failed grants/SQL, wrong backend, lost legacy menu/AR access, unsafe ingress, incompatible Vercel fallback, or unexpected production automation. Preserve evidence; no force/unsafe continuation.

Rollback boundaries:
- Before backend mutation, leave serving deployments intact.
- After committed SQL, use reviewed forward corrections; no blind down migration or dropping billing/history tables.
- Before strict media and any package activation, revert only a rehearsed compatible frontend/function pairing if needed.
- After strict media, **old frontend alone is not a safe rollback**. Both hosts need session-compatible artifacts. Once packages/suspensions exist, old media may bypass entitlements and must not be restored casually.
- Never restore an old database over new financial/audit history, weaken RLS/MFA, expose private buckets or delete assets to recover. Any production database restore/containment beyond this window needs separate explicit approval.

**Approval requested, not assumed:** the bounded coordinated technical window above, with stop gates and exclusions. No production rollout has started. Source merging is closed.

## Bounded execution and recovery included in this one approval

No repeated permission is needed for the ordered SQL/function/frontend steps, routine checks, bounded normal test traffic or minor reversible operational issues in this exact scope. Included recoveries: retry transient network/provider failures with the same immutable inputs; rebuild/re-upload the same frozen commit and approved public environment; redeploy the same reviewed function bundle and named server configuration; select a prevalidated session-compatible frontend artifact; pause the cutover while keeping holds active. Record every retry and outcome. Do not rotate unrelated credentials, introduce new source/SQL, reopen legacy grants, restore old media after entitlements are active, roll back database history, or overwrite production from backup. An insufficient recovery, tenant/security risk or major failed gate stops execution and needs one revised scope.

Manual hosting actions affect only the two named zaqoota-app projects. Use an explicit production-targeted manual deployment from the frozen source/artifact (Cloudflare production branch production, correct public backend; Vercel same source and production public configuration), record provider deployment/source IDs, and promote only after each checkpoint. This does not authorize re-enabling automatic builds, advancing the production branch or changing Node/runtime settings. If available provider permissions cannot perform that route while preserving holds, stop rather than broadening access.

## Final preflight status

See [portable evidence](evidence/2026-11-14-preflight.json). Both holds/serving IDs and both rendered menus confirmed; production still22 historical records/zero candidates; three Git baselines freshly match hosted statements; manual encrypted R2 backup remains available with fresh authenticated manifest. Production is missing only the two new traffic configuration names (managed values exist); values were not retrieved. Configure them only under this approval. No production change has been made. Continuity PR44 merged as ca415ee4ae656cb0ad5e131d3de39ea56920102d; its application/SQL/runtime configuration objects are identical, and candidate93db1a9 remains frozen. Source-only approval did not approve this rollout.

Respond with explicit approval of this complete coordinated release scope if accepted. Do not interpret acknowledgment, approval of documentation, or previous source/backup approvals as production authorization.
