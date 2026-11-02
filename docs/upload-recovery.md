# Upload retry recovery

Completed binary uploads are retained by File identity and restaurant/item/bucket
scope for the current editor/browser session. Saving or retrying the same selected
file reuses that path; a failed binary upload remains retryable. Gallery retries
look for a matching scoped storage-path record before inserting another row.

Model publication retries verify the dish's active model against the completed
GLB/USDZ paths. A matching active model is treated as success. An uncertain network
outcome that cannot be confirmed is not automatically resubmitted, since doing so
could create another model version. Explicit database rejections can be retried.

This client-side recovery does not persist through page reloads, selecting a new
File object, or another device. Cross-session exact-once behavior requires a
backend idempotency key and database uniqueness constraints, whose deployed
definitions are not available in this checkout. No existing or shared Storage
objects are automatically deleted.
