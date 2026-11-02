# Owner API improvement plan

Baseline: `main` at `f38cb8d`. Each branch was created locally from this baseline.
Before starting each subsequent task, update its branch from the latest `main`
after the preceding reviewed fix has been merged. Do not combine unrelated fixes.

Current step: `fix/promotion-reorder-errors` is implemented locally with focused
regression tests. No other fix branch has implementation changes yet.

## 1. Behavior bugs

| Branch | Scope | Acceptance checks |
| --- | --- | --- |
| `fix/promotion-reorder-errors` | Inspect Supabase update errors, stop at the first failure, and return the real error instead of reporting success. | First/later returned errors, rejected requests, successful updates, empty input, and missing client. |
| `fix/promotion-create-options` | Preserve explicit `is_active` and `menu_item_id` creation options. Reconcile the alternate promotion API with the currently rendered section. | Inactive stays inactive; dish links are retained; existing callers keep their defaults. |
| `fix/owner-mutation-results` | Verify affected rows for mutations that promise to change an existing record; define idempotent deletion behavior separately. | Zero-row updates cannot claim success; tenant filters remain present; already-deleted behavior is explicit. |
| `fix/media-upload-recovery` | Preserve successful upload paths for retries and distinguish upload success from database linking/publication success. | Failed inserts/publication reuse uploads; retries do not duplicate files or model records. Cleanup must never delete linked or shared objects. |
| `fix/atomic-owner-ordering` | Save complete gallery/promotion ordering in database transactions. | A failed reorder leaves all previous ordering intact; concurrent operations cannot mix orders. Requires backend schema, constraints, and RPC review before implementation. |

Promotion creation and promotion ordering compatibility helpers are called by
`OwnerPromotions.tsx`. The current dashboard renders `OwnerPromotionsSection.tsx`
instead, so distinguish an API defect from an immediately reachable dashboard bug.

## 2. Shared upload validation

Branch: `refactor/upload-validation`.

- Share model size/extension validation and limits between upload entry points.
- Apply consistent image validation to branding, covers, and gallery uploads.
- Validate zero-byte and malformed inputs with predictable error messages.
- Match documented Storage restrictions; frontend validation does not replace
  server-side content validation or authorization.

## 3. Shared storage path generation

Branch: `refactor/storage-paths`.

- Centralize bucket identifiers, tenant/item path construction, and unique names.
- Normalize supported stored path formats without mixing buckets or signed URLs.
- Validate path segments and prevent accidental overwrite collisions.
- Keep the existing storage layout compatible; no asset migration in this task.

## 4. Shared error handling

Branch: `refactor/owner-api-errors`.

- Prefer structured error codes to broad message-substring checks.
- Distinguish missing RPCs, authorization, validation, transport, and database errors.
- Keep backend failures observable without misreporting existing RPCs as missing.
- Standardize result contracts incrementally without breaking component callers.

## 5. Diagnostic logging

Branch: `fix/owner-upload-logging`.

- Gate verbose upload diagnostics behind an explicit development/debug setting.
- Remove unnecessary emails, identifiers, and file details from routine logs.
- Preserve actionable operation/error context without logging credentials or signed URLs.

## 6. File splitting and cleanup

Branch: `refactor/owner-api-modules`.

- Separate restaurant, category, dish, promotion, photo, and model responsibilities.
- Put shared validation, paths, and errors in the corresponding shared modules.
- Keep `ownerApi.ts` as a compatibility re-export while migrating actual callers.
- Remove redundant wrappers, unused exports, and dead component paths only after
  checking all callers. Do not remove independent working features.
- Preserve public API behavior and existing tenant filters; no UI redesign.

## Execution and validation

1. Start with promotion-reorder error reporting, then promotion options and
   mutation-result correctness.
2. Establish shared validation, paths, and errors before revising upload recovery.
3. Complete transactional ordering when the required backend source is available.
4. Simplify diagnostics and split modules after behavioral contracts have tests.

For each change: add focused regression coverage, run TypeScript and the build,
and report remaining backend-dependent checks. Commit/push when requested, then
continue to the next branch after review and merge. No production writes are
needed for unit tests; use a mocked Supabase client.
