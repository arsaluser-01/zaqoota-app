# Work log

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

## November14: PR44 approved source merge and post-merge verification

Founder approved only head1361921ceaefc814a5dbaeaee3e48cc4b2677e2c,23 files, normal merge. Rechecked current head/base/mergeability/CI, exact scope, unchanged runtime/SQL/Edge/deployment configuration, read-only CI without production credentials, and both provider holds. Marked ready and merged once as ca415ee4ae656cb0ad5e131d3de39ea56920102d, parents93db1a9 and1361921. No squash/rebase/force/auto-merge.

Main [application43548477445](https://github.com/arsaluser-01/zaqoota-app/actions/runs/43548477445) and [continuity43548477562](https://github.com/arsaluser-01/zaqoota-app/actions/runs/43548477562) succeeded. Only these ordinary main-push checks ran; no privileged backup/migration job. Reloaded provider dashboards: Vercel Don't build anything; Cloudflare production automaticDisabled, previewsNone; source/serving IDs unchanged and both actual /m/6182f307 menus rendered. Cloudflare mainca415ee entry shows No deployment available. No settings changed. Current catalog read confirms production22 historical entries, galleryv3/modelv1/no traffic; staging retains its independent baseline plus five release candidates, trafficv1/model-galleryv3. Earlier workflow/security/device/recovery tests reused, not falsely rerun.

PR43 had already merged as93db1a9 under earlier approval and was not touched. No production database roles/access/export/SQL, Edge/frontend deployment, credentials/operator/billing/Auth/DNS/SMTP, asset deletion or backup activation. Frozen application reference remains93db1a96f19299166d65208a110f16e446d99558; source-only continuity merge does not advance runtime. [Evidence](evidence/2026-11-14-pr44-merge.json).

Requested tracked state/roadmap updates are isolated on fix/post-merge-project-state from updated main; they are not another implied main merge. [Remaining roadmap](REMAINING_ROADMAP.md) marks completed prior recovery/key custody, staging-only implementations, pending production acceptance/operations and deferred commercial/product decisions. No general feature/audit sprint. Root PROJECT_STATE/pilot-handoff/business/SRS drafts preserved untouched. Next action: one separate complete technical-release approval; roadmap is not authorization.

## November14: coordinated technical release approved, preflight stop before production

Founder explicitly approved frozen93db1a9, five pinned SQL hashes, three reviewed functions, named server-only settings, both manual production hosts, bounded tests/recovery and exclusions. Recorded approval granted, release blocked, production steps0. No source modification/merge, production mutation, credentials/operator/billing/Auth/DNS/SMTP/asset deletion or backup scheduling performed.

Read-only frozen hash/CI checks passed. Existing R2 snapshot was freshly downloaded for full ciphertext comparison and its fresh manifest authenticated with existing key;31 files/265,387,070 bytes/52 logical Storage entries. Existing same-host full recovery evidence reused, not rerun. Initial local authentication-helper path error corrected and check retried without remote writes. Material table/identity/MFA/settings matches; Storage has no post-capture updates/new Auth users. Full Auth row fingerprint differs; hash-only34-column comparison isolates updated_at only, with security fields matching. No Auth records printed. Private extraction/recovery artifacts protected and ignored.

Current production22 historical entries/galleryv3/modelv1/no traffic, zero helper roles; old definitions/HTML/direct assets preserved, not claimed complete rollback package. Holds and serving IDs unchanged, both actual menus rendered. Configuration names read only; new traffic settings absent.

Major preflight gate: official Vercel65.16.0 whoami reports logged out; Wrangler4.162.0 unauthenticated. Existing browser dashboard sessions are not CLI credentials. Vercel creation form inspected/cancelled without submission; safe production-targeted frozen path not proven. Cloudflare documented held Git-project direct-upload route requires authenticated Wrangler. No complete safe two-host window confirmed, so stopped BEFORE SQL or settings. No temporary provider accounts, broad grants, borrowed R2 access or hold changes used. Additional founder-reviewed narrow deployment authentication is needed; the release scope itself remains approved and routine steps must not be re-requested.

[Durable release report](TECHNICAL_RELEASE_STATUS.md) and sanitized portable evidence preserve passed/blocked/unverified distinctions. Root unrelated drafts intact. Next: hosting access/consent only, then recheck preflight and resume approved stages if safe. Physical candidate AR, production owner/tenant/media acceptance and commercial gates remain unverified/deferred.


## November14: deployment authentication approved and preflight passed

Founder personally completed Cloudflare/Vercel login. Correct Cloudflare account and Vercel project/scope confirmed; Vercel no-upload production dry inspection passed on frozen93db1a9. Narrow Cloudflare Pages/account/user scope retained; default unrelated scopes deliberately absent. Keyring helper installation fixed; optional reauthentication timed out; original session remains in Windows-user-only protected profile outside Git, with cleanup planned. Vercel uses a dedicated protected external profile. No credentials recorded.

Fresh R2 full ciphertext comparison/manifest/key check passed,14 material comparisons match, Auth34-column comparison differs only updated_at, schema16 tables/17 functions/16 policies/66 constraints match baseline, production history22 retained, source/SQL/function/artifact hashes match, no active business writes observed. Both serving menus/holds/IDs verified. Complete supported manual paths confirmed: Wrangler upload to existing production branch; Vercel existing project production deployment, optional skip-domain then promote. No source change, new hosting purchase or hold change. Approved release is now in progress; zero SQL applied at this checkpoint.


### Release checkpoint 2026-11-14T12:21:21.554Z
Traffic migration1 applied transactionally; five new tables have RLS, ingress RPCs service-only, legacy writers retired, minute17 hourly ephemeral maintenance confirmed. Existing business data/history preserved. First provider confirmation expired without SQL; identical retry succeeded. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count1/5; approved function deploy count0/3; promoted hosts0/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T12:22:22.736Z
Media admission migration2 verified: new RPC service-only, existing owner/business data and22 old migration entries preserved. Strict media endpoints not yet deployed. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count2/5; approved function deploy count0/3; promoted hosts0/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T12:23:16.721Z
Admin foundation verified: six billing tables with RLS, three reviewed plan versions, zero operators/subscriptions/payments/charges; MFA requirement and anonymous reporting denial confirmed. No production operator created. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count3/5; approved function deploy count0/3; promoted hosts0/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T12:57:25.787Z
Subscription safeguards verified: all3 existing restaurants in legacy access, menu/AR allowed for all3, all8 dishes retain AR switch, all published menu hashes identical, no assignments/payments/charges. Unknown/unassigned entitlement denied. Provider confirmation expired before SQL once; identical retry applied and verified. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count4/5; approved function deploy count0/3; promoted hosts0/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T12:59:00.192Z
Fifth reporting migration verified: dashboard/page/financial reporters guard is_admin/MFA, anonymous/service direct reporting denied, ordinary authenticated entry still guarded. No operators/subscriptions/payments. All5 SQL transactions recorded, original22 history entries and business invariants preserved. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count5/5; approved function deploy count0/3; promoted hosts0/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T13:06:41.334Z
configuration Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count5/5; approved function deploy count0/3; promoted hosts0/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T13:06:41.542Z
Traffic endpoint v1 verified: session200, trusted-header spoof403, untrusted-header hash unchanged, event recorded once, replayduplicate, altered replay400, invalid session401. Local verification profile-path mismatch corrected; only read-only verification was retried. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count5/5; approved function deploy count1/3; promoted hosts0/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T13:10:57.475Z
Cloudflare production manual upload287e6eaa verified: all6 static hashes match frozen artifact, menu/dish/owner/Admin deep routes return correct entrypoint, actual menu/prices/branding/photos render. Git production branch not advanced; holds unchanged. Wrangler warned about unrelated root working changes, but upload was only the six frozen clean-worktree dist files. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count5/5; approved function deploy count1/3; promoted hosts1/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T13:25:57.113Z
Vercel approved frozen source built READY, previewed through existing SSO, manually promoted. Canonical domain resource and project production target both confirm dpl_5qEv... source93. All6 actual files hashed; public key/backend correct; browser-secret scan and4 deep routes pass; live menu renders. Provider-generated filenames differ from local Windows artifact; both manifests retained. Empty deprecated deployment alias list resolved using authoritative mapping; no hold or protection setting change. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count5/5; approved function deploy count1/3; promoted hosts2/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T13:30:33.132Z
Strict model signer activated only after both hosts verified. Normal signed GLB authorized/downloaded with valid magic/hash; missing/invalid sessions401, unknown dish404, unsigned private-model access400. Actual provider version3 recorded, not inferred from old active version1. No physical placement claimed. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count5/5; approved function deploy count2/3; promoted hosts2/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T13:35:34.067Z
Strict gallery v5 verified from reviewed bundle: valid session200, missing401, unsigned private photo400; downloaded2 photos match preserved backup hashes. Actual foreign-dish model/gallery404 and wrong restaurant session401. Bounded13-model burst gave12 successes/1 rate limit; same diner's gallery and second diner's model still200. No model bulk download or physical AR claim. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count5/5; approved function deploy count3/3; promoted hosts2/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T13:43:02.120Z
Production role-context assertions passed for the existing owner and separate registered nonmember; private data/Storage/reporting isolation holds. Initial custom-GUC binding attempt failed before assertions; same-statement binding correction passed with no DML. Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count5/5; approved function deploy count3/3; promoted hosts2/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Release checkpoint 2026-11-14T13:59:43.257Z
acceptance Source 93db1a96f19299166d65208a110f16e446d99558; production Supabaseabgyyzuhsupcsvroxpfs; actual migration count5/5; approved function deploy count3/3; promoted hosts2/2. Holds active. Evidence: [release ledger](evidence/2026-11-14-production-release.json). No authorization expansion.


### Coordinated technical release completed 2026-11-14T14:01:16.489Z
Founder-approved frozen93 release executed:5 transactional migrations, named server-only traffic config, public-traffic1/model3/gallery5, Cloudflare287e6eaa and Verceldpl_5qEvRhhfctGx69sJjG7GXAtq4KAh. All3 published menu hashes unchanged; legacy menu/AR access preserved; operator/agreement/payment/charge counts0. Actual elapsed token/link expiry denied and fresh reauthorization passed; private hashes, replay/spoof/rate/tenant checks passed. Real authenticated Vercel owner7/30day analytics/edit form read-only and ordinary-owner Admin denial verified; inline3D rendered on both hosts. Cloudflare owner/physical devices still incomplete. Original22 migration records preserved;27 total. Both holds verified, source mainca/production Gitb826 unchanged; temporary Wrangler/Vercel CLI sessions officially logged out and checked. No rollback or observed menu outage; native confirmation expiry before SQL1/4 retried identically, local verification path/GUC/alias assertions corrected without production changes. Existing Nov14 pre-release backup/keys retained, not a new post-release capture. No production operator, billing/content/Auth/DNS/SMTP/backup scheduling change. Technical deployment complete does not imply commercial readiness. [Full report](TECHNICAL_RELEASE_STATUS.md), [portable ledger](evidence/2026-11-14-production-release.json).

### Final durable handoff validation
Project-state render/check and all six continuity test groups passed after final records. Frozen source worktree remains clean at93db1a96f19299166d65208a110f16e446d99558. Only tracked documentation/evidence is committed on fix/post-merge-project-state; no new main merge or application source change. Cloudflare owner private sign-in and physical device response remain pending; handoff browser tabs retained. Root unrelated PROJECT_STATE.md, restaurant-pilot-handoff.md and business/SRS drafts remain uncommitted and untouched. Current report: docs/ai/PRODUCTION_RELEASE_RESULT.md.


### Acceptance follow-up 2026-11-14T17:08:32.172Z
Late provider-confirmation reply reconciled read-only: all5 release migrations recorded, migration4 admin_subscriptions hosted20261114125619; never reapplied or reopened approval. Founder Cloudflare sign-in completed; actual authenticated dashboard/memberships and7-day analytics observed. No real content edits. Founder says Android final-URL test is done; individual checks not specified and clarification requested; no independent device claim. Evidence: [acceptance follow-up](evidence/2026-11-14-acceptance-followup.json). No production mutations, deployment, credentials, new source or merge. Next: receive precise Android outcomes; named operator/MFA still separate approval.


### Android acceptance clarification 2026-11-14T17:10:59.887Z
Founder reports placement, inline3D and exit/relaunch pass; correct size FAIL; permission-denial recovery unknown. No independent physical verification. Tracked acceptance remains incomplete, despite technical deployment completion. Asked dish, too large/small and intended dimensions. No model/source/production change; no publish approval inferred. Evidence: [Android acceptance](evidence/2026-11-14-android-acceptance.json). Next: determine dimensions and prepare isolated correction before separately approved publication.


### Corporate Lemon research/prototype 2026-11-14T22:11:46.183Z
Read user attachment and live authenticated POS passively;0 controls activated,0 request replays, no credentials/private business snapshots persisted. Visible order types/table/cart/placement vs invoice controls observed; hidden templates treated as DOM-only evidence. Public official API/sandbox/price contract not found; generic vendor root not used as integration documentation. Zaqoota cart source and read-only schema/policy catalogs inspected; no public orders/order_items returned. New feature/corporate-lemon-order-prototype from updated mainca415ee4; latest24d615c continuity records carried so live release facts not regressed. Added isolated local Node mock/review/status UI, synthetic mapping/price validation, tenant/visitor guards, concurrency/idempotency, receipt reconciliation/safe retry and sanitized audit.12 tests passed; retry Promise serialization and fetch Host-test assumptions corrected. Browser timeout→reconcile→explicit mock acceptance passed; desktop light/390px dark screenshots saved, no horizontal overflow. Live runtime/DB/Edge/workflows/config unchanged, both hosting holds freshly read and unchanged. No vendor contacted, real order, deployment, merge, service purchase or Supabase write. [Research](../integrations/CORPORATE_LEMON_RESEARCH.md), [evidence](evidence/2026-11-15-corporate-lemon-research.json). Next: verified vendor contact and permission to send sanitized inquiry, then official contract/sandbox/restaurant approval. AR-size failure remains separate, not silently marked passed.


Publication: [draft PR45](https://github.com/arsaluser-01/zaqoota-app/pull/45), feature/corporate-lemon-order-prototype → main, initial implementation8704dfa45f682e85536c86ac57b7a152ab9e9552. Draft only, no merge/deploy. Includes prior24d615c continuity records plus isolated research/prototype; disclose38-file scope, existing runtime/config trees unchanged. Prototype-only files formatted for review; final tests/checker rerun. Original root unrelated work preserved. New user-facing screen content is entirely synthetic. Vendor contact/contract remains the next permission gate.
