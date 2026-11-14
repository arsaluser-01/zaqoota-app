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
