# Scheduled encrypted recovery — prepared, inactive

The real production-source/R2 recovery and USB key-copy evidence remains valid. This runner builds on the same authenticated archives; it never prunes or overwrites an old snapshot, object or checkpoint. It is not enabled by committing this file or its tests.

## Runner and credentials

Run `node scripts/backup/scheduled.mjs /private/zaqoota/repository` on an explicitly approved private runner with native PostgreSQL 17, Node 22+ and rclone. Inject source, Storage, encryption-key and R2 credentials from its approved secret store; never put them in source, browser variables, logs or GitHub. Windows DPAPI material cannot simply be copied to Linux. The separately held USB key remains the disaster-recovery copy, not a file uploaded with backups. Retain exact source-host/TLS guards.

Required activation flags: `ZAQOOTA_SCHEDULE_APPROVED=YES`, the real source project reference, `ZAQOOTA_R2_ACCOUNT_ID`, `RCLONE_CONFIG_BACKUP_TYPE=s3`, `RCLONE_CONFIG_BACKUP_PROVIDER=Cloudflare`, exact R2 account endpoint and bucket-scoped S3 credentials. `R2_DESTINATION` must be `backup:restaurant-platform-backups/production-PROJECTREF/scheduled`. Set the approved alert URL/origin and `ZAQOOTA_ALERTS_APPROVED=YES` using the existing operations module. The existing one-week R2 token expires November 20; a recurring job needs an explicitly approved credential lifecycle. No paid runner, long-lived credential or alert destination has been created.

Without the existing database password, `ZAQOOTA_USE_TEMPORARY_CLI_LOGIN=YES` additionally requires `ZAQOOTA_CLI_EXPORT_APPROVED=YES`, a protected `SUPABASE_ACCESS_TOKEN` and the pinned official Supabase CLI. The runner parses temporary connection fields in memory from the supported dry-run command; it never logs the script or passes the account token/password as CLI arguments. This creates/refreshes Supabase's short-lived CLI DB role, so approval is required before activation. Every capture still selects the allowed role and forces read-only transactions. This preparation does not renew the one-session production access approval indefinitely.

## Schedule and failure detection

Suggested private-runner cron (not installed; scheduler clock must explicitly be UTC). 02:00 UTC is 07:00 Pakistan time:

```cron
0 2 * * * /usr/bin/node /approved/zaqoota/scripts/backup/scheduled.mjs /private/zaqoota/repository
0 * * * * /usr/bin/node /approved/zaqoota/scripts/backup/cli.mjs health /private/zaqoota/repository 26
```

Use the runner's secret injection facility; do not paste exports into crontab. Logs must be access-restricted. The capture lock refuses overlap and stale crash locks require operator review. Downloaded-byte checks must pass before a new immutable checkpoint is published. Capture, transfer/check or alert errors exit nonzero and emit only the fixed operational envelope. An approved external dead-man/freshness monitor is still needed to catch the entire runner being offline; an on-host hourly check alone cannot establish that. Test real notifications with the chosen recipient before enabling the schedule. No SMTP/domain decision is needed for an existing approved HTTPS alert integration.

## Retention and restore

Initial target: 7 daily, 4 weekly and 3 monthly recovery points. **No pruning/deletion is implemented or activated.** Measure growth and seek separate approval before retirement; old real backups remain intact. Bucket locks can prevent credential-based deletion but materially constrain recovery operations and require a separately reviewed configuration. The scoped R2 write permission itself can delete objects; these tools never issue that operation.

The existing manual rehearsal prefix and the new scheduled prefix are independent. Select a timestamped checkpoint from `scheduled/checkpoints`, download `objects/` and `snapshots/` into a NEW protected repository and copy the chosen checkpoint content to its local `LATEST`. Authenticate/extract using the separately recovered key, bootstrap a fresh local Supabase with matching Auth schema versions and loopback-only ports, verify Storage readiness, run `restore-supabase-local`, then check hashes, owner login, tenant denials and menu behavior. Never restore over production or a populated target; never replay old migration history as executed migrations. Recover runtime/provider secrets separately.

Safe tests cover activation guards, temporary-role parsing/approval, phase ordering, immutable checkpoint publication, overlap prevention, transfer failure and failed alert delivery using synthetic dependencies. Actual scheduling, secret-store integration, credential refresh on a hosted runner and external notification/dead-man delivery remain unverified until approved and configured. No recurring charge has been introduced.
