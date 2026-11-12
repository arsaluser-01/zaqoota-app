# Media authorization fairness — prepared, not deployed

This fix depends on fix/analytics-ingestion-protection and reuses its short-lived restaurant/IP-bound server-issued sessions. Both model and gallery handlers preserve all publication, dish availability/archive, tenant, path and approved-model checks. Signing still lasts 900 seconds. New media admission is service-only; private source files are not moved or made public.

Initial per-minute limits are separate: model 12/session and 600/IP/restaurant; gallery 30/session and 1200/IP/restaurant. Session admission remains bounded. Only verified gateway identity is used; a client UUID alone cannot bypass the IP ceiling. Rejections are counted privately. The old common gallery_request_limits counter is not deleted because rollback/old deployed clients may still need it.

Clients coalesce session admission, renew once after expiry and preserve abort/stale-dish protection. A transient SDK fetch failure gets at most one retry; a 429 is never retried automatically. The old gallery direct-fetch fallback retried every HTTP error, including limits; it is replaced by this bounded official-client recovery. Photos remain available when 3D authorization fails; no camera auto-launch behavior changes.

## Activation gates

Code approval is not deployment approval. First reconcile migration history, establish real backups, validate the trusted header at Supabase ingress, approve server secrets and the prerequisite traffic endpoint/migration. Then test both media handlers and the new client together in the isolated preview. All active public frontend builds must support sessions before strict media handlers are deployed; in particular, the older Cloudflare production build is incompatible. Do not update that deployment or Vercel without permission. Keep owner signing/upload/publication functions unchanged.

Rollback needs the old frontend AND both old handler bodies as a coordinated set. New private counters can remain. Do not restore anonymous direct analytics writers casually; that is a separate security tradeoff requiring approval. Never make models public as rollback.

Local evidence: media.local.mjs runs the traffic prerequisite and this migration in disposable PostgreSQL, simulating 40 clients behind one NAT. Each gets model/gallery access; one model-heavy client's denial does not block their gallery or another client. Tenant/IP/dish/session and service-only grants are tested. Model/gallery handler tests preserve visibility and signing checks; publicMedia tests cover 401 renewal, cancellation, bounded transport retry and no retry on 429. These are not physical AR or hosted gateway/load tests. Android placement, exit/relaunch, denial recovery and iPhone Quick Look remain device acceptance gates.
