# Database structure baseline

The first Zaqoota tables were created outside this repository, so `supabase/migrations` alone cannot build a
database. This folder holds the missing start, copied from staging's own update history on 29 December 2026.
It contains structure and access rules only: no restaurant, customer or login records.

**Do not run these files on staging or production.** They already have this structure.

| File | What it is |
|---|---|
| `20261112113526_staging_current_schema_baseline.sql` | The structure staging started from. It already includes the first three migrations. |
| `as-applied/20261129232646_staff_dispatch_profiles.sql` | The version staging ran. The file in `migrations` was edited afterwards. |
| `fingerprint.sql` | Read-only query that fingerprints a database's structure. |

`scripts/admin/cart-session-qa/structure.mjs` combines them with the migrations into an in-memory database.
`supabase/tests/tenant_isolation.local.mjs` uses it to prove that one restaurant cannot reach another.

## What must be kept exact

Some migrations refuse to run unless an earlier function matches to the byte. Because of that:

- never edit a migration after it has run anywhere; add a new one;
- nine migrations have to be applied with Windows line endings, as staging did. `structure.mjs` lists them.

A fresh hosted database therefore cannot be built with `supabase db push` alone.

## Comparing with a hosted database

Run `fingerprint.sql` (read-only), save the `fp` value, then:

```
node scripts/admin/cart-session-qa/compare-structure.mjs fingerprint.json
```

Staging on 29 December 2026 matched, with two known differences:

- `service_queue_changed` is missing on staging. Live messages were not ready when that migration ran, so staff
  screens check every 15 seconds instead.
- `menu-assets`, an old public file area, has no migration. It also exists on production with a few files, so
  include it in backups.

Production on 1 January 2027, before its 66 waiting updates, matched the baseline plus the migrations up to
`20261113042317`, apart from `menu-assets`. Its admin portal functions have Unix line endings, where staging's have
Windows ones. The 66 updates still apply, with the other eight files in the list kept on Windows endings.
