# Branding uploads: 5 MiB

The shared frontend validator and branding/promotion upload API already enforce 5 MiB (`MAX_PHOTO_SIZE_BYTES`). This migration raises the existing branding bucket's 2 MiB restriction to 5 MiB and retains JPG/PNG/WebP restrictions. Public visibility and tenant policies are unchanged. No database migration was applied by preparing this branch.

Before production: apply this single migration to the existing staging schema (do not treat this incremental file as a full baseline). With a real member session, upload valid 2–5 MiB images and an exact 5 MiB image, reject 5 MiB + 1 byte and unsupported MIME types, and deny uploads under another restaurant prefix. Verify logo, cover and promotion image rendering. Query `storage.buckets` to confirm `branding.file_size_limit = 5242880`. The existing validator boundary tests cover the frontend; actual authenticated Storage writes still require staging.

Rollback, if required after checking existing larger assets: restore `file_size_limit` to 2097152. This affects future uploads, not existing objects.
