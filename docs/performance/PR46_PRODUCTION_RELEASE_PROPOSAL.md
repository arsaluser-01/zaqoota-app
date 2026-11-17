# PR46 — single coordinated technical production-release approval

**Prepared, not approved or executed.** Final staging checks passed within the stated scope. Founder reports Android menu/photos/inline3D/table placement/exit-reopen/repeated camera passed, with no camera errors. Permission-denial recovery is NOT TESTED; iPhone unverified; known AR sizing remains separately deferred. These are disclosed limits, not invented camera failures or new asset approvals.

## Exact inputs and approvals

- PR46: https://github.com/arsaluser-01/zaqoota-app/pull/46 ; branch fix/media-performance-staging → main; normal merge commit only. The single founder approval must pin the full final PR-head SHA shown in the published approval request/PR body. Later source changes invalidate that authorization.
- Frozen reviewed runtime: 0dc4e5fb229caf4ecd5789dde9e62e4262801003. Subsequent acceptance/handoff commits change documentation only. Before merging/deploying, prove the runtime trees and source hashes remain identical to this commit; do not silently deploy a different candidate.
- Current main baseline: ca415ee4ae656cb0ad5e131d3de39ea56920102d; current production runtime93db1a96f19299166d65208a110f16e446d99558.
- Production Supabase: abgyyzuhsupcsvroxpfs. Cloudflare accountd9f7cd9840534316e5c087f82e685ff3 / Pages zaqoota-app. Vercel arsaluser01-6925 / zaqoota-app.
- [Final acceptance and Android evidence](../ai/evidence/2026-11-18-pr46-final-acceptance.json). [Reviewed source and rollback-function hashes](../ai/evidence/2026-11-18-pr46-preview.json). [Local production frontend manifest](PR46_PRODUCTION_ARTIFACT_MANIFEST.json):16 files, built only, not deployed, Node26.13.1/Bun1.4.4.

## ONE authorization requested

Approve one controlled window covering marking the exact final PR46 head ready, normal-merging it to main, verifying main CI, securely authenticating official deployment CLIs, deploying the two reviewed media functions, manually releasing the frozen compatible frontend to both named hosts, bounded acceptance checks, the recovery actions below and verified handoff/logout. Keep both automatic-deployment holds throughout. No routine step in this defined scope needs another release-approval request; founder may still need to personally complete official login consent/MFA.

## Mandatory preflight — stop before production mutation on failure

1. Reverify exact approved PR head/base/mergeability/current-head CI and runtime hashes. Check source diff and read-only GitHub workflow permissions; no active deployment/migration/backup automation may be introduced. Both hosting holds must be active: Vercel exit0 / Don't build anything; Cloudflare production automatic disabled and previewsNone.
2. Reverify serving identities, existing menu availability, backend/function/configuration drift, and compatible preserved rollback. Known previous frontends: Cloudflare287e6eaa-38d5-4656-8f94-5bd77e11ff2d and Verceldpl_5qEvRhhfctGx69sJjG7GXAtq4KAh. Preserve the actual currently serving files/manifests and strict function definitions before replacing them.
3. No SQL migration, grant, RLS, entitlement, traffic-secret/header, Auth or Storage access change is needed. Current model3/gallery5 source snapshots match frozen93; recheck before rollout. Traffic1 remains unchanged. Stop on unexplained drift or if an additional change is required.
4. Confirm a quiet release window and available manual host routes. Use only official Cloudflare account/user-read + Pages-write (standard session renewal if required), protected Windows keyring/local sessions, and official Vercel sign-in for the existing team/project. Founder completes consent/MFA privately. No broad permanent token, provider temporary account, paid upgrade or repository credential.

## Authorized execution order

1. Mark the approved PR head ready and normal-merge into main. No squash, rebase, force push or auto-merge. Verify resulting main/application/continuity CI and holds. If any unexpected production build or privileged workflow starts, stop.
2. Use the frozen runtime's production artifact with public production Supabase URL/key and existing canonical menu origin https://zaqoota-app.vercel.app. The local manifest above pins Cloudflare-upload bytes. Privileged credentials, staging backend/menu origin and private media are forbidden in frontend bundles. Rehash before upload; rebuilding must use the same reviewed source/config/toolchain and pass equivalent safety review before use.
3. Deploy public-model-urls first, with reviewed handler/index and shared mediaTiming/mediaAdmission/traffic dependencies. Preserve existing verify_jwt:false plus its server-side visitor-session/IP/admission enforcement. Timing instrumentation is disabled for the production URL. Verify own visible approved active-model signing and rejection cases; do not skip protections.
4. Deploy public-gallery-urls with its reviewed dependencies and unchanged private signing/visibility/ordering checks; verify. Do NOT redeploy unchanged public-traffic or change server secrets/limits. Old and new frontends use the same body/session/signed-URL contract, so this release introduces no incompatible strict-auth cutover.
5. Manually upload the frozen production artifact to Cloudflare Pages zaqoota-app; verify immutable and stable URLs, source metadata, all file hashes, staging/secret absence and SPA routes before advancing. Do not advance the production Git branch or restore automatic builds.
6. Create the matching manual Vercel production build without aliasing/promoting it first, using the existing reviewed manual deployment route and explicit production public variables. Provider-built Linux hashes can differ from the local Windows manifest: capture/scan the actual artifact and verify frozen source/config/commit metadata before promotion. Promote only to the existing zaqoota-app production project once verified; record actual IDs/hashes. If the provider route cannot safely stage/verify before promotion, stop rather than improvise.
7. Run low-volume post-release acceptance on both hosts, then sign out temporary deployment sessions and update tracked project state with actual merge/CI/function/deployment/artifact outcomes and any partial failure.

## Acceptance and preservation

At most20 normal customer menu/dish visits,100 public Edge requests and2 representative GLB downloads total; no concurrency/load test. Ordinary analytics/session/rate-counter telemetry from these visits is included, but no fabricated placement/sales events. Verify published menus/prices/branding/photos, QR/deep-link refresh, automatic preparation/inline3D/private galleries, owner login/session and read-only editor, analytics, expired-link reauthorization, tenant denial and ordinary-owner Admin denial. Use existing authorized accounts; do not create a production operator or edit financial/menu records.

Preserve all existing restaurant ownership, publication, active models, legacy subscription access, agreements/audit history and payment state. Positive operator/MFA staging checks are evidence; do not claim a positive production-operator test when no production operator exists. Record physical post-release checks only when actually performed. Permission-denial recovery remains untested unless deliberately tested with the founder's participation.

## Bounded recovery and stop conditions

- Retry transient provider/network failures at most twice with identical approved input; re-upload the same reviewed artifact or redeploy the same bundle. No unreviewed source/config/SQL workaround.
- On a confirmed availability/access regression, stop forward rollout and restore the preserved compatible93 frontend deployment(s) and/or preserved strict model3/gallery5 source bundles. Provider version numbers will increment; restoration means identical source, not assuming old numbers can be promoted. Verify restored IDs/manifests and access. Active browser tabs may need a normal refresh after a chunk/version transition; do not hide such disruption.
- Old/new media APIs retain the same security contract; never restore a pre-session public-media fallback. Do not restore a database, drop audit/financial data, loosen RLS/MFA or delete Storage objects.
- Stop on tenant leakage, secret exposure, changed grants/limits, wrong backend/menu origin, broken existing menu/AR/owner access, failed CI/hold, incompatible artifact, unexpected automation or insufficient rollback. Preserve holds and evidence. Credential rotation, database restoration or any recovery beyond the preserved reviewed bundles needs separate authorization.

## Explicit exclusions and remaining uncertainty

No replay of five migrations, new SQL, production media replacement, optimized image/GLB publication, AR scale correction, operator/package/payment/suspension action, Auth/callback/DNS/SMTP/domain change, billing/hosting purchase, backup export/scheduling,1,000-user claim, automatic-build restoration, Corporate Lemon or unrelated feature. Optimized copies remain local/unpublished; approval of this performance release does NOT approve those files.

Permission-denial recovery and iPhone Quick Look are unverified; AR size is a known deferred issue. Residual50-visitor media latency remains high despite measured improvement. Commercial Vercel eligibility, email/domain, backup automation and first-restaurant onboarding remain separate operational/commercial gates. This is a technical performance release, not a claim of complete commercial readiness.

After one explicit authorization, execute this scope consecutively with concise updates. Ask again only for new scope/access/cost, unexpected security/data risk, insufficient rollback or a major failed gate requiring a different plan.
