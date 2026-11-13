# Analytics ingestion — prepared, not deployed

The service issues opaque random 30-minute visitor tokens bound to restaurant and a keyed IP digest. Tokens authorize public activity only, never owner access. Client IDs alone are not trusted. The migration adds private RLS-enabled traffic tables and service-only admission/recording RPCs; it does not change restaurant/owner RLS or approval policy. It restricts both old loggers to close their bypass. Receipts reject altered payloads for reused IDs. The existing event-summary trigger and configurable 240/minute restaurant cap are preserved.

Initial limits: 120 new sessions/IP/restaurant/minute; 30 events/session/minute and 600/IP/restaurant/minute. Replay receipts/counters expire after 24 hours; sessions expire after 30 minutes and are removed an hour later. Hourly cleanup touches only these new ephemeral tables; rejection totals remain for monitoring. Rejections/drops must not appear as unique customers or sales. Multiple acquired sessions can still exhaust a restaurant cap: this reduces replay and direct-RPC abuse, not all bot fraud. Consider a free admission challenge before stronger fraud claims.

## Approval required for activation

1. Reconcile hosted/local migration history and capture real database/file backups. Do not blindly db push the existing mismatched history.
2. Verify which ingress header Supabase actually overwrites with the client address. Set ZAQOOTA_TRUSTED_IP_HEADER to that verified header (cf-connecting-ip or x-real-ip); set an independent random >=32-character ZAQOOTA_TRAFFIC_SECRET only server-side. No fallback header or common unknown-IP bucket exists. Missing/unverified setup must fail closed. Local tests do not establish hosted proxy trust.
3. Approve the migration, service secrets and public-traffic Edge deployment (verify_jwt=false; the service key stays in Deno). Immediately verify anon/authenticated cannot invoke open_traffic_session or record_traffic_event.
4. Coordinate the new frontend and backend cutover in the isolated Cloudflare preview first. Applying the logger grant restriction before updating clients stops old telemetry, although menus remain usable. Do not activate the stricter media fix while old Cloudflare production is still advertised. Obtain explicit approval for any production merges/deployments; Vercel stays the fallback.
5. Recheck 7/30 reports, table labels, replay, session expiry and tenant denials. Never load-test shared production resources without permission.

Rollback: revert the frontend if necessary, preserve the private tables for investigation. Restoring old logger grants reopens the known bypass and requires explicit approval. Never automatically drop tables or delete analytics. The new cleanup job is separate from the existing retention job.

Local test: node supabase/tests/traffic.local.mjs <absolute path to temporary @electric-sql/pglite@0.5.16/dist/index.js>. Uses synthetic rows, the exact audited summary trigger and a no-op cron stub; not a hosted pg_cron/header test. 160 Vitest tests, TypeScript and build pass, plus local SQL replay/tenant/visibility/fairness/grant/cleanup tests. Existing bundle-size warning remains. No live change was made.
