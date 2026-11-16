# Remaining roadmap — historical after-PR44 checklist, superseded release status

**Update after authorized execution:** [production release result](PRODUCTION_RELEASE_RESULT.md) and [NEXT_STEPS](NEXT_STEPS.md) supersede pending deployment/authentication statements below. All5 SQL,3 functions and2 frontends are now deployed/technically verified;0 operators/agreements/payments. Existing backup remains verified pre-release; recurring scheduling inactive. Remaining gates: Cloudflare authenticated owner, final physical devices, named operator/MFA, safe real write/billing acceptance, backup/alerts and commercial readiness. Historical checklist preserved to retain the full approval sequence; do not repeat completed rollout work.

This is evidence and sequencing, **not authorization**. Source main is ca415ee4ae656cb0ad5e131d3de39ea56920102d; frozen application release remains93db1a96f19299166d65208a110f16e446d99558. Only PR44 source merging was executed this session. [Merge evidence](evidence/2026-11-14-pr44-merge.json), [recovery evidence](evidence/2026-11-14-recovery.json), [preflight](evidence/2026-11-14-preflight.json).

Status terms: **verified prior** = dated successful execution, not rerun today; **staging-tested** = isolated synthetic tests, not live activation; **source-ready** = implemented, not proof of operation; **pending approval**, **unverified** and **deferred** retain their ordinary meanings. Earlier observations are not guarantees of present device/account behavior.

## A. Production release — P0

| Item | Actual status / next gate |
|---|---|
| Fresh database/Auth/Storage capture | Verified prior November14 recovery point2026-11-13T22-51-40-064Z-e79157cc28480548 (UTC date13, Pakistan date14); no new export in this session |
| Private encrypted R2 upload and independent full download | Verified prior:31 files/265,387,070 bytes; fresh preflight inventory and authenticated manifest also passed. Historical backups preserved |
| Disposable recovery/integrity | Verified prior:42 table counts/fingerprints,52 Storage hashes, tenant/private-model/Auth dependency tests. Same-host disposable recovery, not atomic PITR or original password/OAuth/MFA/device proof |
| Temporary database roles/sessions | Verified prior cleanup, final zero helper roles/sessions; backend ledger was not exhaustive. No credential issued or access changed here |
| PR43 safety review | Already separately reviewed/merged at318da4c → main93db1a9 under earlier approval; do not remerge or rerun privileged tooling |
| Both hosting holds | Freshly verified active before/after PR44. Main merge created no serving deployment; manual/API paths still need approval |
| Migration reconciliation | Read-only22 hosted records preserved; three historical Git definitions matched hosted statements. Five candidates unapplied; never reset/repair history or replay staging/old baselines |
| Five SQL / named server configuration / three functions / both frontends | Source-ready, staging-tested, **production pending one coordinated approval** in [RELEASE_APPROVAL](RELEASE_APPROVAL.md). Do not split routine steps into new permissions |
| Production acceptance | Existing menus rendered on both old frontends. New release menu/Auth/photos/analytics/private-model/tenant behavior not yet production verified |
| Recovery procedures | Boundary/contract and disposable recovery evidence available. New production rollback/forward-recovery remains bounded by the runbook; old frontend alone unsafe after strict media; never overwrite financial/audit history |
| Restore automatic deployments | Deferred until separate exact approval; keep both holds through cutover/acceptance |

At the future release window, reconfirm recovery-point suitability against elapsed time and material source changes. If a refresh is necessary, obtain a separately scoped read-only backup approval; this roadmap authorizes neither another export nor access issuance.

## B. Admin Portal — P0

| Item | Actual status / next gate |
|---|---|
| Backend/frontend redesign and operational controls | Implemented and historically tested locally/staging; current staging has foundation/subscriptions/reporting migrations. Not deployed/activated in production |
| Dedicated production operator / email verification / MFA | Not created; needs separate named bootstrap approval and founder-entered credentials/authenticator. Registry + AAL2 required |
| Search, assignment, custom limits, billing/history, renewal, expiry, suspension/restoration | Staging-tested synthetic workflows; no real production assignments/payments/suspension authorized |
| Production billing authorization acceptance | Unverified; approve exact safe cases before any real financial or entitlement mutation. Receipt recording never implies verification |
| Expired-session recovery / reauthentication | Source implemented and prior isolated Auth/MFA tests; final production operator/session acceptance pending |
| Mobile usability / audit trail | Earlier genuine mobile-width staging screenshots/workflows passed; final production/device/access acceptance pending. No new UI redesign planned |

## C. Backup automation — P0 operational readiness

| Item | Actual status / next gate |
|---|---|
| Read-only manual method | Reviewed PR43 implementation; staging lifecycle and prior production capture/cleanup verified. No write-capable CLI fallback |
| Private GitHub Actions runner | Inactive reviewed template/tooling exists; activation security/configuration review still required. The current CI workflow is testing, not a backup scheduler |
| Protected renewable credentials | Manual scoped access exists with expiry; runner credentials/renewal/permissions not configured or approved for scheduling |
| Offline recovery-key custody | Already founder-verified encrypted USB E: plus separately held password-manager passphrase. Preserve existing keys; no replacement/new custody process needed merely because this checklist says new |
| Independent failure/missed-run alerts | Synthetic mechanisms tested previously; real external destination and delivered notifications remain unverified/inactive |
| Frequency, retention and maximum acceptable data loss | Founder decision/approval required, including budget and restore cadence; no deletion authorized |
| Activate schedule / verify first scheduled run | Not active. Separate approval, protected configuration, actual independent readback and disposable recovery required |

## D. Customer QR menu / AR — P0

| Item | Actual status / next gate |
|---|---|
| Android physical acceptance | Founder reported old prelaunch URL success. Earlier pilot optimized appearance/scale/relaunch passes and Wi-Fi timings exist. This does not verify the final release |
| Photos/dish pages / real-phone presentation | Existing menus render here; final-host physical-phone photo/dish/scale/presentation checks pending |
| Inline3D → AR placement / exit / relaunch | Automatic preparation/source and earlier staging behavior tested; final physical Android release acceptance pending |
| Permission denial, unsupported devices, network interruption | Final-device recovery checks unverified; do not infer from desktop camera failure or simulated tests |
| iPhone Quick Look | Physical test remains unverified; do not advertise verified iPhone AR support |
| QR/deep links/refresh | Existing links render; compatible final-host QR/deep-link refresh acceptance after approved deployment |
| Media controls and legacy paths | Private signing/tenant checks historically tested; new strict admission staging-tested only. Verify expiry recovery and legacy references after release. No public assets removed |

## E. Restaurant owner — P0

Owner login/session recovery, branding/publication, category/dish creation/edit/availability, photo upload/removal/gallery and cross-tenant denial have existing implementation and prior isolated/staging evidence. This session did not sign in or save real restaurant data. Final production acceptance of each remains pending, including package expiry/suspension and quotas under the new backend. Prepare first-restaurant approval for exact safe editing/upload/removal cases; never delete existing content as a smoke test. [Onboarding gates](OPERATIONS_CHECKLIST.md) already exist; no restaurant onboarded by this roadmap.

## F. Hosting/security/monitoring — P0/P1

| Item | Actual status / next gate |
|---|---|
| Commercial eligibility/cost | Vercel dashboard Hobby, non-commercial restriction already verified; do not use as paying fallback without eligible arrangement. Cloudflare technical preview passed; final commercial hosting choice/cost confirmation pending, no upgrade purchased |
| Supabase Free / upgrade threshold | Prior quota/cost assessment exists; no new quote researched here. Production and staging share relevant organization allowances. Before paid operation approve usage thresholds/budget for DB/Storage/egress/Edge consumption |
| Secret isolation/configuration | Build/preview isolation checks source-tested; existing holds active. Two new traffic settings absent at preflight, must be server-only and set only in approved release |
| Error/bandwidth/database/Storage monitoring | Basic provider inspection available; independent operational alerts, thresholds and accountable responder not activated/assigned |
| Legacy3D protection | Inactive tools/instructions merged in PR37; production assets not deleted/modified here. Recheck pinned objects/references/backups and obtain exact access/deletion approval before action |
| Advisor warnings | Earlier security audit exists; outstanding warnings/remedies require targeted pre-launch review, not assumed solved by source presence. Never weaken RLS/MFA to silence them |
| Incident/failed-deployment process | Release stop/rollback boundaries documented; assign named responder/support contact, escalation channel and response expectations before the pilot |

## G. Brand/domain/transactional email — before paid onboarding

Deferred founder/partner decisions: brand availability/trademark checks; approved domain acquisition; DNS and verified sender configuration; owner signup/confirmation/reset and failure-delivery tests; provider limits/reputation. Resend account exists but production SMTP is not activated. Cloudflare owner-confirmation callback still needs an exact Auth decision; do not silently change it. No domain, DNS, email service or billing action authorized.

## H. Subscriptions/manual payments — P1

Versioned working source packages remain Basic Rs1,990/40 dishes/0AR, AR Starter Rs2,990/80/5, AR Premium Rs4,490/150/15; optional setup Rs3,500/6,500/11,500; approved standard model Rs3,000 separately; photography separate. These are working definitions, not a signed live agreement. Final commercial pricing, first restaurant's dates/limits, bank/Raast receipt recording and independent operator verification need explicit approval and production acceptance. Source/staging tests distinguish receipt from verified payment. No external gateway or proprietary card gateway in this release; evaluate Pakistani providers later only if justified.

## I. Deferred product phases

Cart-to-order submission, restaurant notification/acceptance, reliable order status, checkout/online food payments, POS integrations, advanced analytics and extra automated onboarding are **not initial QR-pilot requirements**. Local cart/order preview is not order fulfillment. Prioritize later from customer evidence, feasibility and revenue; do not expand this sprint.

## Required execution sequence and approvals

1. **Recovery readiness:** prior November14 capture/readback/restore passed within documented limits. Reconfirm suitability; obtain fresh-backup approval only if necessary. Preserve keys/history.
2. **Coordinated technical release:** one complete explicit approval for five exact SQL files/hashes in order, named server settings, three functions, both compatible frontends, legacy access snapshot, tests/retries/bounded recovery/stops. No routine repeated permissions once approved.
3. **Production acceptance:** menu/owner/Auth/tenant/media/analytics; named operator and any financial/content-writing cases separately approved; physical Android/iPhone involvement. No real billing mutation silently included.
4. **Operational reliability:** separately approve runner credentials, schedule, retention/RPO and independent alert delivery; verify first scheduled recovery. Assign incident/support ownership.
5. **One restaurant pilot:** approve its package/dates/limits/content/payment cases; publish/verify QR/AR; monitor real usage/support.
6. **Commercial launch:** resolve brand/domain/email, eligible hosting, final pricing/payment collection and onboarding gates before accepting paying customers.

Only source continuity merged this session. No migration, function/frontend deployment, operator, Auth/DNS/SMTP, paid service, real financial action or scheduled backup was executed. Main remains at the exact authorized merge; these requested post-merge records are a separate documentation branch, not another implicit source merge.
