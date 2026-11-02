# Atomic owner ordering: backend implementation required

Status: not implemented or deployed. The existing client loops are not atomic.

This repository contains no Supabase migrations or deployed constraint/policy
definitions. Creating a frontend RPC call without its backend would break saves;
inventing a migration against unknown uniqueness/check constraints could also
break existing data. Backend source or a schema export is required before this
branch can contain a verified transactional implementation.

## Required backend contract

- Authenticated, tenant-authorized transaction for the complete promotion order.
- Authenticated, tenant-and-dish-authorized transaction for gallery order.
- Validate every ID belongs to the target scope, with no duplicate IDs or order
  values, and define whether omitted records are rejected or explicitly retained.
- Serialize concurrent reorder operations with an appropriate parent-row lock.
- Choose a swap strategy compatible with the actual sort-order uniqueness and
  check constraints. Do not assume constraints are deferrable or accept negative
  temporary positions.
- Roll back every write on any validation or update failure.
- Return an explicit success/error contract; retain RLS and role permissions.

## Required client changes after the backend is available

- Replace both per-record update loops with the verified transactional RPCs.
- Include item identity in gallery ordering.
- Reconcile staged photo removals and cover promotion with the complete server
  order before invoking the reorder RPC.
- Reload authoritative ordering after failures and handle missing migrations
  without falling back to unsafe partial writes.

## Verification

Run integration tests against a disposable Supabase/PostgreSQL instance matching
the deployed schema: success, duplicate/foreign/missing IDs, forbidden callers,
forced failure after the first write, unique-position swaps, and simultaneous
reorders. Confirm failed operations preserve all original positions. This cannot
be established by mocking the Supabase JavaScript client alone.
