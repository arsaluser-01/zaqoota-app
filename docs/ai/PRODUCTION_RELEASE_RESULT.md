# November14 production release result

**Frozen93 technical deployment completed and verified; full production/device/commercial acceptance remains incomplete.** Source main is unchanged atca415ee4ae656cb0ad5e131d3de39ea56920102d. Runtime is93db1a96f19299166d65208a110f16e446d99558 on both hosts. Founder approved this coordinated scope and official local provider authentication; no additional source merge or application modification occurred.

## Database and backend

Each exact reviewed LF-normalized SQL/hash from [scope](RELEASE_APPROVAL.md) was verified, applied transactionally and checked before proceeding. Original22 history records preserved; total27. Actual hosted execution versions differ from source filenames:

| Reviewed migration | Actual version | Result |
|---|---|---|
| 20261112103744_traffic_ingestion.sql | 20261114121807 | RLS/service-only ingestion, replay guards; approved ephemeral maintenance17 * * * * active |
| 20261112104646_media_authorization_fairness.sql | 20261114122130 | Service-only separate session/media admission |
| 20261112161559_admin_portal_foundation.sql | 20261114122233 | Protected billing tables, registry+AAL2 guards,3 versioned plans |
| 20261112172019_admin_subscriptions.sql | 20261114125619 | All3 existing restaurants retain legacy menu/AR access;8 dish AR switches retained |
| 20261113042317_admin_operations_reporting.sql | 20261114125735 | Operator reporting guard/grants verified |

All3 published menu JSON hashes match preflight exactly. Final counts3 restaurants/8 dishes/16 models/4 photo records/52 Storage objects. Operators, agreements, payments and charges remain0. No package assignment, suspension or billing activation. Traffic maintenance is not a backup schedule.

Server-only ZAQOOTA_TRAFFIC_SECRET and ZAQOOTA_TRUSTED_IP_HEADER=cf-connecting-ip configured; managed service values unchanged. No privileged browser credentials. Actual function bundles:

| Function | Active version | SHA256 |
|---|---|---|
| public-traffic | 1 | a8ed86d515d5ee591ebefde9f9f657ea64dc8866b0b4873ad7969c284ad7ab26 |
| public-model-urls | 3 | 1b8777f2a4f9435bec32683a56d8b4122abbbdbb83b672b52af32fbd7a87ecf6 |
| public-gallery-urls | 5 | 816cc953f517e96a3a1b143380ffa6b7a84675fb33504270db6b49cc4954d65e |

Order:5 SQL → server settings → public-traffic/ingress test → both compatible frontends → strict model/gallery → acceptance. No strict media before both hosts supported visitor sessions.

## Frontends and holds

| Host | Production deployment | Artifact/source evidence |
|---|---|---|
| [Cloudflare menu](https://zaqoota-app.pages.dev/m/6182f307) | 287e6eaa-38d5-4656-8f94-5bd77e11ff2d | Source93; all6 files match frozen local artifact; [hash manifest](evidence/2026-11-14-cloudflare-artifact.json) |
| [Vercel menu](https://zaqoota-app.vercel.app/m/6182f307) | dpl_5qEvRhhfctGx69sJjG7GXAtq4KAh | Metadata source93; canonical alias/project target agree; [actual6-file manifest](evidence/2026-11-14-vercel-artifact.json) |

Vercel built frozen source on Node26.x; generated hashes/filenames differ from the Windows-built Cloudflare artifact. Both manifests recorded independently; byte-identical cross-platform builds not claimed. Browser bundles point only to production Supabase and contain intended public configuration.

Final provider reads13:57UTC and reloaded dashboards confirm Vercel **Don't build anything / exit0**, Cloudflare production automatic **Disabled**, previews **None**, no deploy hooks. Git main remainsca415ee4; production ref remainsb8268883d195c3739d87332516e698fc6af3055c. No Git branch advancement. Manual authenticated dashboard/API/CLI release routes remain possible; these are automatic-Git-build holds, not total deployment locks.

Wrangler limited OAuth account/user read + Pages write + provider-added offline refresh was stored in verified OS keyring; Vercel used dedicated protected local profile. Both official logout commands succeeded and whoami confirmed unauthenticated at13:59UTC. [Cleanup](evidence/2026-11-14-deployment-auth-cleanup.json). Server HMAC/backup keys preserved; no secrets or private recovery material tracked.

## Acceptance evidence

| Check | Result / limitation |
|---|---|
| Customer | Actual menus, branding, prices, photos, dish and SPA deep links on both hosts pass. All3 menu hashes unchanged |
| Owner | Real existing authenticated Vercel session loads7/30day analytics and edit form with approved model/photos; cancelled without saving. Cloudflare founder sign-in completed; authenticated dashboard and7-day analytics independently observed. Not fresh-password/recovery-email proof |
| 3D/photo | Actual textured burger renders inline on both hosts; automatic preparation ready; Cloudflare back-to-photos works. No camera launch |
| Traffic | Valid session200, forged trusted header403, untrusted header cannot change bound IP hash; labelled event and receipt exactly1; replay duplicate; altered replay400; invalid session401 |
| Private media | GLB and2 photos match preserved backup hashes; unsigned access400, missing/invalid token401; foreign dish404/wrong restaurant session401 |
| Rate fairness |13 model authorizations:12 allowed/1 limited; same diner gallery and second same-network diner model allowed. Not a load/capacity benchmark |
| Real expiration | Elapsed visitor session401 and expired signed model URL400; fresh auth200 and GLB range206. Not forced browser retry-state or physical AR proof |
| Isolation/Admin | Read-only rollback role/JWT assertions for1 membership-bearing owner and1 registered nonmember pass; private tables/Storage/reporting denied to nonmember; real owner browser denied Admin; AAL2 alone cannot grant registry access. No two-owner live-token or production-write test |
| Helpers/advisors |0 backup roles/sessions; no export credential issued. Existing intentional public SECURITY DEFINER warnings, no-policy INFO and leaked-password-protection warning reviewed; RLS/MFA not weakened; Auth changes excluded |

[Full execution ledger](evidence/2026-11-14-production-release.json), [traffic](evidence/2026-11-14-traffic-acceptance.json), [model](evidence/2026-11-14-model-acceptance.json), [gallery/rates](evidence/2026-11-14-gallery-rate-acceptance.json), [authorization](evidence/2026-11-14-authorization-acceptance.json), [expiration](evidence/2026-11-14-expiry-acceptance.json). Initial smoke notes awaited DB checks; ledger includes the final one-event/one-receipt result.

Unverified: final physical Android placement/size/exit/relaunch/permission denial/network interruption, iPhone Quick Look, fresh login/reset, live editing/uploads/removal, privileged Admin/billing acceptance. Older Android pass is founder-reported on an older prelaunch URL. Representative burger has no USDZ. Do not advertise verified iPhone AR. No operator created.

## Failures and recovery boundaries

No rollback or observed menu outage; not continuous uptime monitoring. Native confirmations expired before SQL1/4; read-only checks confirmed no execution, then identical bounded retries succeeded. Local verification profile/GUC/legacy-alias assumptions corrected without unreviewed source/SQL/config changes. Old cached tabs can have analytics gaps after retired direct writers until refreshed; no menu loss observed. QA added limited normal activity/counters, not content or financial changes.

Existing pre-release November14 snapshot2026-11-13T22-51-40-064Z-e79157cc28480548 preserved:31 encrypted files/265,387,070 bytes,52 logical Storage files; fresh full R2 ciphertext/manifest/key checks passed. Prior42-table disposable recovery reused within documented limits, not rerun during release. USB/passphrase custody unchanged. No new post-release snapshot or schedule. Obtain separately scoped capture approval before financial activation if needed.

Old provider deployments and Edge definitions retained. Do not revert to incompatible old frontend after strict media, blindly restore old database, drop audit/financial history or weaken RLS/MFA. Pause for revised approval if compatible artifact/function redeployment is insufficient. No destructive rollback is authorized.

## Next safe step and exclusions

Cloudflare owner acceptance completed. Founder reports final Android test done; clarify per-check outcomes before marking physical-device acceptance passed. Then obtain **named dedicated production operator bootstrap, founder email/MFA and read-only Admin acceptance** approval. No repeat authorization for already completed technical release. Billing/content changes require exact separately approved safe cases.

Before paid onboarding: recurring backups/alerts and post-release capture, incident ownership, eligible commercial hosting (Vercel remains Hobby), final brand/domain/email/callbacks, actual first-restaurant agreement/payment/content acceptance. No purchases, Auth/DNS/SMTP/billing changes, asset deletion or backup scheduling occurred. Technical release does not mean commercial readiness.

Handoff records on fix/post-merge-project-state, not implicitly merged. [Next steps](NEXT_STEPS.md), [roadmap](REMAINING_ROADMAP.md), [history](WORK_LOG.md). Root unrelated edits preserved.

Follow-up: [dated acceptance evidence](evidence/2026-11-14-acceptance-followup.json). Read-only hosted history reconfirmed migration4 already exists as20261114125619; no second execution or prompt. Founder reports Android test completion only; individual placement/scale/relaunch/permission outcomes await clarification. Cloudflare authenticated owner dashboard and real7-day analytics independently observed; no content saved.

## Android acceptance correction — founder-reported

[Specific device feedback](evidence/2026-11-14-android-acceptance.json) supersedes the earlier unspecified test report: table placement, inline3D and exit/relaunch PASSED; correct size FAILED; permission-denial recovery UNKNOWN. No independent device verification. Determine dish, scale direction and intended dimensions before an isolated correction; do not guess or silently republish a model. Technical components remain deployed; full AR acceptance is not passed. No production change made for this report.
