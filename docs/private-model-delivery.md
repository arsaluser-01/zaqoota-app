# Private customer model delivery

This change keeps the existing model review/approval/upload workflow. Binary validation and a new approval workflow are deferred by product decision. Customer access is limited to an approved active model for a published, available, non-archived dish. It does not make that existing approval process a trusted binary validator.

`public-model-urls` deliberately serves anonymous menu customers. Deploy it as a public Edge Function (JWT verification disabled), with the service credential supplied only by Supabase's server environment. It validates menu/dish/model relationships, ignores caller-provided paths, uses the existing private rate-limit RPC, and signs GLB/USDZ for 900 seconds. Responses are not cacheable. The client requests only after an explicit 3D action, renews with one minute remaining, defers renewal during AR/hidden pages, rechecks on resume, and requires a fresh explicit AR tap after expired-link recovery. No camera launch is attempted after an asynchronous authorization request.

Owner inspection now creates a fresh authenticated signed URL for each inspection. The migration adds tenant-scoped Storage SELECT for that purpose and changes the existing models bucket to private. Upload and approval policies/RPCs are unchanged. Public logos and covers remain public; known links can persist after unpublishing. Existing signed media links remain usable until expiration even after a visibility change.

## Safe rollout and rollback

1. Save the existing `models` bucket configuration and Storage policies; preserve the current function definitions, application deployment and existing records. Use isolated test accounts/restaurants only.
2. Deploy `public-model-urls` first, while the bucket is still public. Verify its publication/archive/availability/approval/tenant checks with disposable fixtures.
3. Deploy this frontend to a Vercel preview and verify signed GLB/USDZ URLs reach the viewer. Do not change main directly.
4. Apply the private-bucket migration in the testing environment and verify signed reads, denied anonymous public URLs, owner upload/inspection, and all denial cases. Restore public visibility after the test if the current main deployment still uses public URLs.
5. Merge/deploy the updated frontend before leaving the bucket private. Existing clients loaded before rollout may need a refresh. Only then promote the private-bucket setting permanently.
6. Rollback: restore the prior frontend and `storage.buckets.public` value for `models`, then remove only `models_members_read_signed` if it did not exist before this change. Do not delete models, uploaded objects, existing policies, or alter approval records.

Android Scene Viewer and iPhone Quick Look must be checked on real phones with reachable HTTPS signed URLs: first launch, re-entry, token expiry, denial/unsupported-device fallback, and weak network. Desktop/unit tests cannot certify those paths. No device success is claimed without that evidence.

## Asset quality and copying

Browser 3D/AR transfers the model to the device. Private storage and temporary links control access, not copying or extraction; this is not DRM. Customer UI has no explicit download controls. Upload optimized customer-facing GLB/USDZ copies through the existing workflow where source assets permit it; keep original high-quality source assets outside customer delivery. Existing assets are not automatically simplified or replaced by this change because no source-quality/visual-accuracy comparison has been approved.
