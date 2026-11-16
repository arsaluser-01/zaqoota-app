# Zaqoota — current project state

<!-- state-summary:start -->
- Verified state date: 2026-11-16T20:36:50.978Z
- Reviewed source baseline: ca415ee4ae656cb0ad5e131d3de39ea56920102d
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

The November14 coordinated technical release is complete. Frozen live runtime remains `93db1a96f19299166d65208a110f16e446d99558`; current main base is `ca415ee4ae656cb0ad5e131d3de39ea56920102d`. Five migrations and three compatible functions were released; existing restaurant legacy access remains recorded in the [release ledger](docs/ai/evidence/2026-11-14-production-release.json). Do not repeat the release.

November17 performance changes are unmerged on `fix/media-performance-staging`, from fetched main. Approved staging-only model/gallery functions v5 were deployed and tested; frontend code splitting is built and browser-checked locally against staging, not hosted or deployed to production. Original media remains preserved; optimized image and lossless GLB copies are local and unpublished. [Sprint report](docs/performance/PERFORMANCE_SPRINT_2026-11-17.md), [evidence](docs/ai/evidence/2026-11-17-performance.json), [November16 audit](docs/performance/HOSTING_AUDIT_2026-11-16.md).

Both automatic hosting holds were rechecked unchanged. No production settings, SQL, credentials, media, source deployment or billing changed. Android scale remains failed from prior founder feedback; no scale correction in this sprint. iPhone/permission recovery, production operator, commercial email/hosting eligibility and scheduled backup activation remain pending their separate approvals. Prior R2 backup/recovery keys preserved.

Follow [NEXT_STEPS](docs/ai/NEXT_STEPS.md), [WORK_LOG](docs/ai/WORK_LOG.md), [environment inventory](docs/ai/ENVIRONMENTS.md) and [access boundaries](docs/ai/ACCESS_GUIDE.md). Historical preflight prose in older work-log entries is not current deployment status. Root unrelated edits and Corporate Lemon branch remain untouched.
