# Dish photo proposal handoff

Base: commercial branch #284 merge `a82161c6dab7947917797b760b5bb39f368fcfd1`. This candidate supersedes the earlier enforcement patches. It adds proposed values of 1 total photo for Menu and 3 for Service/Growth in Admin Package Drafts. Unset remains available. No published version, subscription, owner upload path, or Storage policy is changed. The separate `proposed_dish_photo_limit` metadata key has no entitlement reader.

## Blocked enforcement

The current application sends files to the hosted Storage API, then attaches their paths separately. A timeout does not establish which step committed. The upstream Storage uploader writes bytes before committing metadata. Its permission probes can run under a savepoint that is rolled back, so a policy-side registry write cannot be treated as durable. An isolated SQL-only fixture does not exercise that boundary. [Storage uploader source](https://github.com/supabase/storage/blob/master/src/storage/uploader.ts#L154-L314)

Before enforcing caps, implement a committed reservation transaction independent of Storage policy evaluation. Bind one immutable path and a stable request ID to the restaurant, dish and save attempt. Confirm which hosted standard-upload version rechecks authorization during finalization and prove expiry/abandonment fences both late metadata commits and attachment. Do not reuse abandoned paths. Lock finalization, abandonment and attachment against the same intent state. Cleanup should list only confirmed abandoned objects after that fence, remove them via the authorized Storage API and verify via a fresh read. A lost response should retry by the same request ID. [Storage deletion documentation](https://supabase.com/docs/guides/storage/management/delete-objects)

Acceptance requires a disposable Storage instance matching hosted upload behavior, independently connected callers racing for the last reservation, one tab abandoning while another holds an upload, lost responses on reserve/upload/attach/delete, and quota recovery after deliberate cleanup. Existing photos, legacy history, and drafts have no cleanup side effects in this patch.
