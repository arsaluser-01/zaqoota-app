# Backup and restore readiness — code only

Update: the Supabase-specific format-2 tools and real disposable local acceptance are documented in [supabase-recovery-tools.md](supabase-recovery-tools.md). The original standalone restore path below is retained for compatibility; production/off-site recovery remains unverified and unactivated.

No full hosted backup, new credential, off-site store or schedule has been activated. Two legacy public GLBs already have local recovery copies and matching SHA-256 restore checks in the ignored phase1-prelaunch artifact directory. Those files remain publicly accessible pending separate approval.

## Prepared tools

Node >=22.23.4; native matching PostgreSQL 17 pg_dump/pg_restore/psql required for database operations. No new application dependency or always-on personal computer is required. Initial preparation could not reach Docker; the new format-2 tooling now passes a real synthetic local Supabase restore. Production-source and off-site recovery remain unverified.

- `node scripts/backup/cli.mjs keygen .backups/keys/recovery.key`: generates a 32-byte AES key without printing it. Save a second protected copy in a separate password manager/offline location. File permissions on Windows must be checked; POSIX mode flags alone do not establish a Windows ACL.
- Configure secrets securely outside Git: ZAQOOTA_BACKUP_KEY_FILE (local) or ZAQOOTA_BACKUP_KEY (runner), ZAQOOTA_SOURCE_PROJECT_REF, ZAQOOTA_SOURCE_URL, ZAQOOTA_BACKUP_SERVICE_KEY, PGHOST, PGPORT, PGDATABASE=postgres, PGUSER and PGPASSWORD/PGPASSFILE. Never use VITE variables for these credentials. Do not paste secrets into chat.
- `node scripts/backup/cli.mjs capture .backups/repository`: transaction-consistent native custom database dump, private file bytes, bucket/config metadata and encrypted manifest. Source sessions are forced read-only. Source identity/TLS are checked; hidden libpq host/service overrides are rejected. Database dump has no --no-privileges flag: RLS, grants/functions/schema/data are required, not just menu rows. Password hashes inside an Auth dump are sensitive and must stay encrypted.
- Storage exporter uses only GET and object-list POST; no Storage writes/deletes/policy changes. File inventory is recursive/paginated, unchanged file versions reuse checksum-verified local encrypted objects, and new downloads are hash-checked against size metadata. Initial source size budget is 2 GB, configurable only after review. Wrong metadata or a corrupt cached object fails the snapshot instead of quietly promoting it.
- AES-256-GCM uses unique IVs and authenticated context. Database, manifests and file bytes are encrypted. `.backups/keys` is separate from `.backups/repository`; upload ONLY the repository. Never sync the key alongside it. Store the recovery key before depending on this encryption.
- `node scripts/backup/cli.mjs extract .backups/repository SNAPSHOT_ID .backups/disposable-NEW`: decrypts and checks all database/object hashes into a NEW protected directory. No existing destination is overwritten. The restore map preserves actual bucket/object paths; local files use checksum names, avoiding filename traversal and Windows name collisions.
- `restore-local-database PATH_TO_VERIFIED_DATABASE_DUMP`: requires PGHOST localhost/127.0.0.1/::1, a database named zaqoota_restore_..., and ZAQOOTA_RESTORE_TARGET_IS_DISPOSABLE=YES. Refuses remote/source targets and nonempty databases before pg_restore; no --clean option. This imports an archive into a disposable PostgreSQL database, not a running Supabase Auth/Storage service.

Key custody, credentials and off-site activation are still required. Losing the key makes the backups unusable. An encrypted backup on the same drive alone is not dependable disaster recovery.

## Practical $0-first off-site operation for 3–5 restaurants

Recommend a PRIVATE operations repository running a daily hosted Linux job and manual dispatch, copying only encrypted repository files to a separate private R2 Standard bucket with immutable/no-delete uploads. Do not put service credentials into a public application repository. Limit workflow permissions, pin actions, protect its main branch/environment, review who can edit workflows, and verify failure notifications. Do not run on pull_request or pull_request_target. The template has manual dispatch only and is disabled unless an explicit approval variable and private repo are set; no schedule is enabled by this PR.

R2 free Standard allowance: 10 GB-month, 1M Class A and 10M Class B operations/month; excess storage $0.015/GB-month, A $4.50/million, B $0.36/million. Usage is account-wide and metered; activation/payment information needs approval, and free limits are not a hard no-charge guarantee. GitHub runner allowances are shared with other jobs and plan-dependent. A <=5 GB repository upload budget leaves headroom but does not account for other R2 usage. No paid plan is selected.

Do not redownload unchanged 326 MB media nightly: that alone is about 9.8 GB source egress/month before customer traffic. First snapshot downloads all bytes; incremental reuse avoids that cost. Supabase egress still applies to changed files and database exports. Download the encrypted off-site repository/state before capture on an ephemeral runner.

The tool deliberately retains existing recovery points; no automated snapshot/object deletion is implemented. Initially monitor weekly, retain at least 7 daily + 4 weekly restore points, and approve a reference-aware retention/prune procedure before accumulated data approaches the upload budget. A non-deleting uploader will not remove remote snapshots if local ones are lost. A size/job failure requires intervention; verify last-success age daily rather than assuming cron ran. After approval add a modest off-peak UTC schedule and test notifications. No schedule can guarantee exact execution time.

## Production-source/off-site restore acceptance — still pending

1. Establish credential access without exposing keys, capture a real archive in a quiet menu-edit window and verify referential consistency. Database and Storage inventories are not a single atomic snapshot; bytes changing during capture cause failure/need a new inventory, and archived/orphaned metadata must be inspected.
2. Start a fresh local Supabase stack or explicitly approved disposable project. Never restore into abgyyzuhsupcsvroxpfs. Bootstrap managed roles/extensions/config correctly. Do not blindly replay all managed Auth/Storage schema objects into an already initialized platform. Reconcile the 22 hosted migrations versus 3 tracked migration files and preserve RLS/grants/triggers/cron definitions.
3. Restore database data/schema using the documented Supabase-compatible procedure. Do not replay production cron jobs or email delivery automatically. Bootstrap platform configuration/secrets deliberately. Restore Storage through the sandbox Storage API using the encrypted manifest and checksum files; the current toolkit extracts these files but intentionally does not upload them into any live service.
4. Verify table counts and representative rows, Auth identities/login/recovery in a sandbox mail sink, owner A/B denial, menu prices/photos/model bytes, published/draft behavior, analytics totals, private signing and stable QR codes. Exercise a second restore from the off-site copy plus separately held key. Record RPO (daily target 24h) and actual restore time; no achieved RTO is claimed.
5. Retain the original production records/files and disposable rehearsal logs until review. No source deletion or production restore is a test step.

Database dumps do not include Storage bytes. Supabase Free does not supply managed daily backup entitlement; Pro from $25/month adds managed database backups but still needs file backups. A manual computer copy is a temporary safeguard, not the automatic off-site solution.

## Validation completed

`node --test scripts/backup/backup.test.mjs`: authenticated encryption roundtrips, empty/large objects, key/AAD/ciphertext tampering, no plaintext publication on failed authentication, existing-file preservation, source/target/traversal guards, recursive Storage inventory using a fake read-only API, and synthetic snapshot extraction pass. Synthetic archive bytes are explicitly not pg_dump output. The new native synthetic Supabase restore passes (see the format-2 runbook). Actual source credential access, off-site upload, scheduled execution and real operational notification delivery remain unverified.

Sources checked 12 Nov 2026: https://supabase.com/docs/guides/platform/backups ; https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore ; https://supabase.com/docs/guides/storage/s3/authentication ; https://developers.cloudflare.com/r2/pricing/ ; https://docs.github.com/en/billing/concepts/product-billing/github-actions

## Current recovery and automation status — 13 November 2026

The earlier unverified status is historical: the production-source encrypted R2 snapshot, clean disposable Supabase recovery, all 52 Storage hashes and independently held USB recovery key were verified in the existing recovery report. No production overwrite occurred. See supabase-recovery-tools.md for the final result and backup-runner-decision.md for the selected, still-inactive scheduler. The sealed public-key template replaces the older symmetric-key workflow recommendation; do not place the historical recovery key in GitHub.
