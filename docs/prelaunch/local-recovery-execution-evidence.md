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

## Next gate

Verify app catalog differences beyond counts and exercise the actual encrypted FoodLantern backup, extraction, and restore path against this bootstrap, including normal tenant permissions and application-level post-restore checks. The current legacy harness restricts container identities; any adapter must prove fresh target ownership and loopback isolation rather than weaken those protections.
