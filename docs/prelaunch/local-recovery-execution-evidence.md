# Local recovery execution evidence

This is progress toward the FoodLantern restore gate, not a completed app restore or pilot approval.

## Pass 1: native Supabase service recovery

- Used cached PostgreSQL 17.11.0.011, GoTrue v2.197.0 and Storage API v1.88.0. Created a fresh source and a fresh target sequentially. Both used a network-disabled database container's loopback, with no published ports. No existing local stack or hosted system was used.
- Created one fake identity, verified sign-in at source, and captured a native data-only logical archive of `auth.users` and `auth.identities`. A fresh target started with zero users. Restored both tables, then signed in with the original synthetic password and verified the same user ID and a fresh access token.
- Uploaded a private synthetic file with embedded binary bytes, fetched it through the source Storage API, copied the captured bytes to fresh target Storage, and verified the target API returned the identical byte sequence. The fixture's private bucket was recreated; this was not a test of FoodLantern's bucket-policy and object SHA manifest restore implementation.
- All temporary containers were confirmed removed. No staging/production data, credentials, or notifications used.

## Pass 2: recovered the current FoodLantern schema structure

- Verified the old baseline digest and stripped exactly its two settings inserts before replay.
- Started fresh, disconnected stock Auth and Storage containers. Restored the baseline; verified all three source-only early objects already existed. Created only the local synthetic private models bucket required by the migrations.
- Applied 31 pinned app migrations in recorded staging order, excluding two production-style scheduled-job registration blocks. Reached the staging smoke-check totals of **12 schemas and 59 base tables**, with zero restaurants in the local fixture. All temporary containers were confirmed removed.
- This matches app schema/table counts, not a definitions, grants, or policy parity certification. No hosted data, existing containers, working checkout, or deployed app was changed.

## Catalog fingerprint result

The read-only staging and offline replay catalogs were compared with the same PostgreSQL search path. The check covered 1,120 definitions grouped by kind and schema, including relation settings, columns, constraints, indexes, triggers, views, routines and the sampled scope of Storage policies on `storage.objects`. **65 of 66 groups matched.** The one known routine difference is `public.service_transition(uuid, uuid, boolean)`: staging adds parentheses around the same existing AND predicate before OR, which does not change operator precedence. The unnormalized check initially flagged 21 additional differences in foreign-key and policy formatting; these disappeared with the shared search path.

This is not a complete privilege parity proof: owners, all ACLs, cron jobs, and full managed-service behavior were outside this comparison. The specific actual FoodLantern capture, extract, and restore workflow remains unverified.

## Pass 3: project-format encrypted backup and restore

The actual FoodLantern `capture`, `extract` and `restoreSupabase` code ran end to end against two separate disposable Supabase installations with no published ports. The source contained 12 app schemas, one synthetic restaurant, one fake Auth account and one binary object in the private models bucket. The fresh target had independent credentials and no existing app records.

- Format-2 encrypted capture and authenticated offline extraction passed.
- The restored restaurant row matched. The original fake password signed in, returning the same user ID with a new access token.
- Storage returned identical binary bytes and the expected private models policy was present.
- A second restore into the populated target was refused. Temporary containers and local extracted artifacts were removed.
- The optional Windows rehearsal adapter inspects only non-sensitive Docker metadata, requires an immutable container ID, matching fresh role/label, no network or published ports, no host mounts, and an automatically removed temporary-data container. It leaves the legacy path and all core target checks intact. A total of 35 backup unit tests passed locally.

A second passing run included two fake Auth accounts, a restaurant membership and a draft menu item. Before capture the owner had normal direct private-file access. After restore the owner signed in and fetched identical file bytes; a signed-in nonmember of that restaurant was denied by the same ordinary endpoint. A repeat restore into the populated target was again refused. No package was activated. The local Auth fixtures must set `GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated` so issued user tokens carry the standard role; without it source access was already denied, independently of backup. It is not a current offsite backup, deployment, schedule activation, or real alert delivery. The application's default branch currently has backup-tool CI, not a live backup schedule.

## Next gate

Verify offsite backup freshness and independent failure alert delivery in separately approved scope. Local native and integrated app recovery proofs do not activate or verify a hosted backup schedule.
