# Synthetic offline restore rehearsal

This optional drill exercises the existing encrypted backup file reader on generated data and reopens the result in a fresh embedded PostgreSQL instance. It does not read repository backups, environment credentials, production or staging data. It does not contact a hosted database, Storage, object repository, provider, or monitoring service. The optional PGlite package belongs to this drill only; normal app and backup dependencies do not change.

From this directory, make the pinned local dependency available (for example, `npm install --ignore-scripts --package-lock=false` in this directory if obtaining it is approved for your environment). Then run:

```sh
npm run verify
```

The script uses a new restricted temporary directory, two disposable embedded PostgreSQL instances, generated rows and media, and a one-use random encryption key. It removes its files at exit and emits a redacted JSON result. No project URLs, shell commands, backup directories, or key paths are accepted.

A pass means authenticated extraction reconstructed both expected menu rows and an exact media hash; post-snapshot data was not included, tenant read isolation and price/foreign-key constraints remained effective, a wrong key failed closed, and a changed ciphertext could not publish the affected object or a completed restore map. It does **not** mean the managed Supabase restore, physical database custom dump tooling, original authentication, external media serving, secrets/providers, replacement-host recovery, or independent custody of the real key passed. The drill's database payload is an embedded PostgreSQL data directory wrapped in the format-1 encrypted container, not a deployable Supabase or `pg_restore` backup.

The timer is monotonic from authenticated extraction through reopening and verifying the embedded database and media hash. It excludes generating the snapshot, provisioning a replacement host, retrieving the offsite backup/key, and application/service acceptance. It is not an operational RTO or RPO measurement. For a real gate, separately approve an authenticated current offsite inventory, independent key recovery on an isolated replacement machine, and timed application/Auth/Storage verification against agreed objectives. This drill does not activate backup scheduling or alerting.
