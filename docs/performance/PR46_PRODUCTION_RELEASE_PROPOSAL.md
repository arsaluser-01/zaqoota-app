# PR46 coordinated merge and production proposal — not approved

**Status: held pending acceptance.** The approved staging preview is deployed; Android was deferred and the last final-config customer browser revisit was blocked by an approval-review usage limit. Do not request or execute production rollout as though all acceptance passed. No PR merge, production build/promotion or function deployment is authorized by this document.

## Frozen inputs and readiness gates

Runtime source: `0dc4e5fb229caf4ecd5789dde9e62e4262801003`. Subsequent PR46 commits must be documentation/evidence only; compare runtime hashes in [preview evidence](../ai/evidence/2026-11-18-pr46-preview.json). Before an execution approval, pin the **exact final PR head**, verify current-head application/continuity CI and main ancestry, and record production frontend artifact hashes. Those hashes cannot be copied from a staging-configured artifact.

Required remaining acceptance: final preview menu/dish/preparation/inline/fallback after config correction; founder Android placement and exit/relaunch, permission-denial recovery; owner/Admin smoke after final candidate freeze. Real-food poster/GLB variants remain outside this release. iPhone Quick Look is unverified and must not be advertised as verified. Known AR scale issue remains separate. Confirm whether any unresolved latency or device failure blocks the intended pilot before requesting release authorization.

## One future authorization scope

Once gates pass, request **one** coordinated source merge and technical release, covering:

1. Mark PR46 ready and normal-merge its exact newly verified head into main, without squash/rebase/force/auto-merge. Keep production automatic-build holds. Verify main CI; source merge alone is not deployment.
2. Read-only preflight of serving IDs, current production Edge definitions/JWT settings, public config and backend compatibility. Preserve the currently serving frontend artifacts and functions. No SQL/schema/migration/grant changes are required by PR46.
3. Build the frozen compatible source locally with approved **public production** Supabase URL/key and the existing canonical production menu origin (`https://zaqoota-app.vercel.app`, unless a separately reviewed choice is approved). Never reuse staging URL/key/menu origin or server-only credentials. Record/scan all production artifact hashes before uploading; stop on leakage or mismatch.
4. Deploy only changed `public-model-urls` and `public-gallery-urls` bundles, including reviewed shared timing/admission/traffic dependencies. Source hashes are in preview evidence. Timing wrapper stays disabled for production's URL. Keep current trusted-IP secret/header and JWT behavior unchanged. Do **not** redeploy unchanged public-traffic1 or configure new secrets. Verify each endpoint before proceeding. Both old/new frontends use the same response/session contract, so no strict-auth cutover is introduced.
5. Manually deploy/promote compatible frontend artifacts to Cloudflare Pages `zaqoota-app` and Vercel `arsaluser01-6925/zaqoota-app`, preserving holds, Git production branch and configuration. Record exact IDs/source/artifact hashes and verify each host before proceeding. Include secure official CLI login and personal consent if required; no broad permanent tokens, new paid plan or temporary provider account.
6. Low-volume acceptance: existing menus/prices/branding/photos, QR and refresh, owner authentication and read-only editor, scoped Admin denial/MFA, analytics/replay/session behavior, private model/gallery signing and expiry recovery. Do not create operators, assign packages, verify payments, suspend restaurants, edit real menus or run load tests as acceptance. Record any normal telemetry.
7. Official logout of temporary deployment sessions and durable project-state update, including partial failure. Do not restore automatic builds or activate backup scheduling.

## Compatibility and rollback boundaries

Current read-only preserved production functions are model **v3** and gallery **v5**; all source files match frozen runtime93db1a96f19299166d65208a110f16e446d99558. Provider version numbers will increment on redeployment; rollback means re-uploading the preserved reviewed bundle, not assuming an old version number can be promoted. Current known frontends are Cloudflare287e6eaa-38d5-4656-8f94-5bd77e11ff2d and Verceldpl_5qEvRhhfctGx69sJjG7GXAtq4KAh; reverify them before mutation.

Proposed bounded recovery within the same future approval: retry transient upload/network failure at most twice with identical verified inputs; re-upload the same artifact; restore preserved compatible93 frontend(s) and/or preserved strict session-aware model/gallery bundles if access or availability regresses. Old and new bundles retain the same admission API and signed-URL contract. No database restoration, role change, policy weakening, data deletion or old unprotected media fallback.

Stop immediately on tenant leakage, secret exposure, changed grants/config, wrong backend/menu origin, unexpected deployment, broken existing menu/AR access, inability to preserve a compatible rollback, or failure requiring new source/SQL/infrastructure. Preserve holds/evidence, state exactly which host/function is active, and request revised authorization. No automatic migration rollback exists or is needed: PR46 contains no migration.

## Exclusions

No media publication, AR scale correction, five-migration replay, billing/operator activation, Auth/callback/DNS/SMTP/domain change, paid upgrade, production credential rotation, backup export/scheduling, unbounded load test, Corporate Lemon or new product feature. Commercial Vercel eligibility, email/domain and operating readiness remain separate gates.

**Next action now:** complete the remaining staging/device evidence. This proposal must be finalized with the actual PR head, current CI and production artifact review before one explicit execution request. Do not seek piecemeal permissions for routine steps once that complete scope is approved.
