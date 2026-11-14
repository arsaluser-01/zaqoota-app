# Zaqoota — current project state

Current handoff summary; [structured facts](docs/ai/state.json) drive the checked summary. Historical documents are not current authority.

<!-- state-summary:start -->
- Verified state date: 2026-11-14T08:09:25.028Z
- Reviewed source baseline: ca415ee4ae656cb0ad5e131d3de39ea56920102d
- Production release: blocked
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

| Layer | Actual state |
|---|---|
| Integrated source | PRs #34–#44 merged; main ca415ee4ae656cb0ad5e131d3de39ea56920102d; application43548477445 and continuity43548477562 CI passed; frozen application candidate93db1a9 |
| Existing production | Customer/owner/analytics/private-model functionality runs on previous frontends and media functions; menus rendered on both hosts |
| New release | Five SQL candidates, public-traffic, matching strict media and compatible frontends: not production applied/deployed or approved |
| Admin/subscriptions | Implemented and tested locally/staging; not production activated; no operator or paid agreements created by this work |
| Recovery | November14 production-source encrypted R2/readback/disposable restore passed: 42 tables, 52 logical Storage files; helpers cleaned up |
| Operations | Backup scheduler/alerts inactive; brand/domain/SMTP deferred; paid onboarding conditional |
| Continuity | PR44 merged normally; CI active, mandatory server blocking unavailable; post-merge roadmap records on fix/post-merge-project-state |

Production Supabase abgyyzuhsupcsvroxpfs has 22 hosted migration records and zero of the five new release candidates. Isolated staging xhmjsqpegnmexqasjuvr has its independent baseline plus all five. Never reset/repair production history or replay a staging baseline.

Vercel serves 35f561354ed943842ec5d4c6c9f2aedf48c7f958; Cloudflare serves b8268883d195c3739d87332516e698fc6af3055c. Automatic-build holds stay active. [Environment inventory](docs/ai/ENVIRONMENTS.md) records IDs, timestamps and verification limits.

Resume via [NEXT_STEPS](docs/ai/NEXT_STEPS.md), [DECISIONS](docs/ai/DECISIONS.md) and [ACCESS_GUIDE](docs/ai/ACCESS_GUIDE.md). Preflight is complete: obtain [one comprehensive release approval](docs/ai/RELEASE_APPROVAL.md). Previous backup/source-only approvals are not rollout authorization.

Fresh checks: [preflight evidence](docs/ai/evidence/2026-11-14-preflight.json). Onboarding, MFA and inactive backup activation: [operations checklist](docs/ai/OPERATIONS_CHECKLIST.md).

Portable evidence: [baseline](docs/ai/evidence/2026-11-14-baseline.json), [recovery](docs/ai/evidence/2026-11-14-recovery.json). Prior test results are dated observations, not reruns. Android success is founder-reported on an older prelaunch deployment; final-host Android placement/relaunch/permission recovery and iPhone Quick Look remain unverified.

History: [WORK_LOG](docs/ai/WORK_LOG.md) and [archived tracked state](docs/ai/history/PROJECT_STATE-pre-continuity.md). Old public-model-bucket claims are superseded: current models and item-photos are private. Root unrelated local drafts were preserved, not silently incorporated into this branch.

Continuity activation review: required-check rulesets are unavailable on this private repository's current plan; main is unprotected. Tested CI plus a visible PR/manual merge checklist is the fallback, not mandatory server enforcement. [Exact configuration and limits](docs/ai/ENFORCEMENT.md). PR44 source merge completed under exact approval; runtime candidate stays93db1a9. Post-merge documentation branch is not implicitly merged.

Current roadmap and completion/approval distinctions: [remaining roadmap](docs/ai/REMAINING_ROADMAP.md). Latest [PR44 merge evidence](docs/ai/evidence/2026-11-14-pr44-merge.json) supersedes earlier pending-PR status. Backup/recovery were already verified November14; PR43 was already merged, not repeated. Founder has now approved the exact coordinated release. It is blocked before any production mutation on missing deployment-tool authentication.

Current execution status: [approved technical release stopped at preflight](docs/ai/TECHNICAL_RELEASE_STATUS.md). No migrations/functions/settings/frontends executed; both holds and old deployments preserved. Existing approval remains recorded; only additional hosting authentication/consent needs resolution before rechecking all gates.
