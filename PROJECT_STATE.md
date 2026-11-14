# Zaqoota — current project state

Current verified handoff; [structured facts](docs/ai/state.json) and [release evidence](docs/ai/evidence/2026-11-14-production-release.json) distinguish deployment from acceptance and commercial activation.

<!-- state-summary:start -->
- Verified state date: 2026-11-14T22:11:46.183Z
- Reviewed source baseline: ca415ee4ae656cb0ad5e131d3de39ea56920102d
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

| Layer | Actual state |
|---|---|
| Source main | ca415ee4ae656cb0ad5e131d3de39ea56920102d; PR44 source merge and application/continuity CI passed; no new source merges |
| Frozen live runtime | 93db1a96f19299166d65208a110f16e446d99558 deployed manually to both production hosts November14 |
| Production backend | Five reviewed migrations applied transactionally;27 total hosted records, original22 preserved. public-traffic v1, public-model-urls v3, public-gallery-urls v5 |
| Restaurant continuity | All3 existing restaurants retain legacy menu/AR access; all3 published menu hashes unchanged;8 dishes,16 models,52 Storage files |
| Admin/subscriptions | Backend and UI deployed; ordinary owner denied Admin. Zero operators, agreements, payments or charges; no commercial billing activation |
| Acceptance | Menus/photos/deep links/inline3D, analytics7/30days, read-only owner form and role-context isolation passed. Cloudflare authenticated owner/dashboard/analytics verified; founder reports Android placement/inline/relaunch pass, size FAIL; permission recovery and iPhone unverified |
| Hosting safety | Vercel exit0 hold and Cloudflare productionDisabled/previewsNone verified; temporary local deployment CLI sessions signed out. Manual authorized routes still possible |
| Recovery/operations | Existing November14 encrypted R2 backup/readback/recovery retained, fresh preflight readback passed. This is a pre-release snapshot. Scheduler/alerts inactive; keys unchanged |
| Continuity | These handoff records are on fix/post-merge-project-state, not implicitly merged. Current private GitHub plan cannot enforce required checks; read-only CI/manual review fallback |

Vercel serves dpl_5qEvRhhfctGx69sJjG7GXAtq4KAh; Cloudflare serves287e6eaa-38d5-4656-8f94-5bd77e11ff2d. Both source93db1a9. Production Git branch remainsb8268883d195c3739d87332516e698fc6af3055c. See [environment inventory](docs/ai/ENVIRONMENTS.md) and [technical release report](docs/ai/TECHNICAL_RELEASE_STATUS.md).

Resume [NEXT_STEPS](docs/ai/NEXT_STEPS.md), [remaining roadmap](docs/ai/REMAINING_ROADMAP.md), [decisions](docs/ai/DECISIONS.md), [access/security boundaries](docs/ai/ACCESS_GUIDE.md). Do not repeat migrations, merge another PR or infer new production permissions from this completed release.

No operator creation, agreements, payments, live content edits, Auth/DNS/SMTP/billing changes, asset deletions, new backup exports or scheduled backups occurred. Real devices and authenticated production write workflows are not verified by desktop/read-only tests. Brand/domain/email remain deferred; no commercial launch claim.

Historical evidence: [recovery](docs/ai/evidence/2026-11-14-recovery.json), [preflight](docs/ai/evidence/2026-11-14-preflight.json), [PR44](docs/ai/evidence/2026-11-14-pr44-merge.json), [WORK_LOG](docs/ai/WORK_LOG.md), [archived state](docs/ai/history/PROJECT_STATE-pre-continuity.md). Root unrelated drafts remain untouched. Secrets/private recovery material never belong in tracked handoffs.

November15 separate research: [Corporate Lemon findings/prototype](docs/integrations/CORPORATE_LEMON_RESEARCH.md). Passive live POS inspection only; no controls or records changed.12 synthetic local tests and desktop/mobile-width browser checks passed. Official API/sandbox/pricing unverified; no live integration. Branch feature/corporate-lemon-order-prototype from updated main carries latest24d615c continuity records. Existing production release, deployment holds and Android scale failure remain unchanged.
