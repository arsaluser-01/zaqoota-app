# Zaqoota — current project state

<!-- state-summary:start -->
- Verified state date: 2026-11-17T22:07:58.853Z
- Reviewed source baseline: ca415ee4ae656cb0ad5e131d3de39ea56920102d
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

The November14 coordinated technical release is complete. Frozen live runtime remains `93db1a96f19299166d65208a110f16e446d99558`; current main base is `ca415ee4ae656cb0ad5e131d3de39ea56920102d`. Five migrations and three compatible functions were released; existing restaurant legacy access remains recorded in the [release ledger](docs/ai/evidence/2026-11-14-production-release.json). Do not repeat the release.

November17 performance changes are unmerged on `fix/media-performance-staging`, from fetched main. Approved staging-only model/gallery functions v5 were deployed and tested; frontend code splitting is deployed only to the approved isolated PR46 staging preview; production is unchanged. Original media remains preserved; optimized image and lossless GLB copies are local and unpublished. [Sprint report](docs/performance/PERFORMANCE_SPRINT_2026-11-17.md), [evidence](docs/ai/evidence/2026-11-17-performance.json), [November16 audit](docs/performance/HOSTING_AUDIT_2026-11-16.md).

Both automatic hosting holds were rechecked unchanged. No production settings, SQL, credentials, media, source deployment or billing changed. Android scale remains failed from prior founder feedback; no scale correction in this sprint. iPhone/permission recovery, production operator, commercial email/hosting eligibility and scheduled backup activation remain pending their separate approvals. Prior R2 backup/recovery keys preserved.

Follow [NEXT_STEPS](docs/ai/NEXT_STEPS.md), [WORK_LOG](docs/ai/WORK_LOG.md), [environment inventory](docs/ai/ENVIRONMENTS.md) and [access boundaries](docs/ai/ACCESS_GUIDE.md). Historical preflight prose in older work-log entries is not current deployment status. Root unrelated edits and Corporate Lemon branch remain untouched.

November18 continuation: [hosted staging verification](docs/performance/PR46_STAGING_VERIFICATION_2026-11-18.md), [portable evidence](docs/ai/evidence/2026-11-18-pr46-preview.json). Final preview4877ccf3/source0dc4e5f; authenticated owner/Admin and isolation checks passed within recorded scope. Android deferred; final customer recheck blocked by browser approval usage limit. CLI login officially revoked and logout verified. No production release approval requested while acceptance gaps remain.

November18 final acceptance supersedes the earlier deferred/blocked checks: founder reports menu/photos/inline3D/table placement/exit-reopen/repeated camera passed with no camera errors. Permission-denial recovery remains NOT TESTED; sizing remains separately deferred; iPhone unverified. Browser access restored and final4877 dish/photo/preparation/inline/desktop fallback/return, staging QR/share destinations, authenticated owner/Admin and scoped isolation rechecked. Both hosting holds verified; production unchanged. Local-only production artifact prepared from frozen runtime0dc4e5f. [Final acceptance](docs/ai/evidence/2026-11-18-pr46-final-acceptance.json), [single coordinated proposal](docs/performance/PR46_PRODUCTION_RELEASE_PROPOSAL.md). Await explicit approval; no source merge/deployment authorized.
