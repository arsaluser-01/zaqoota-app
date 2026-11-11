# Owner Analytics implementation

Branch: feature/owner-analytics, based on main 6eacb49. Analytics sits directly after Overview and uses the existing owner dashboard, theme, authenticated client and restaurant selector. No fabricated production numbers, new tracking events, paid services or restaurant mutations.

## Scope and interpretation

- Four existing event types: menu opens (repeat opens count), dish-detail views, recorded AR session starts, recorded AR failures.
- Last 7/30 UTC calendar days, including today's partial day; four cards, metric-selectable daily chart, accessible daily-values table and top ten dishes.
- Loading, empty, error/retry states; abort requests on changes/unmount and gate results by restaurant/period/retry key so stale results cannot appear under a different selection.
- No unique visitor, sales, placement, inline 3D-use, all-attempt, or failure-rate claims. Explicit completeness and unmeasured-event notices.
- Retained event detail is the report source. Private daily/monthly summary tables stay private; no schema/table privilege expansion. Existing indexes cover restaurant/time filtering. No raw client-side pagination cap.

## Database approval required before deployment

Prepared migration: `supabase/migrations/20261111012254_owner_analytics.sql`.
Adds only `public.get_owner_analytics(uuid, integer)`, SECURITY INVOKER with empty search_path, authenticated execution only, explicit membership/admin checks, existing RLS and a bounded 7/30-day window. Reads existing menu_events/menu_items; does not modify events, retention, approval policy, restaurant data, or private summaries.

Deploy the migration before merging the frontend PR, then verify with an authenticated owner and a nonmember in the testing project. No hosted schema deployment or PR merge was performed during implementation.
Rollback: revert the frontend PR, then `drop function public.get_owner_analytics(uuid, integer);`. No stored rows require restoration.

Related independent fix: `fix/table-label-event-recording` (14ebcc1) switches the client to the already-deployed label-aware logging RPC. Merge it first to restore future recordings from table labels; historical missing events cannot be reconstructed. No backend changes in that fix.

## Verification

- 139 Vitest tests pass (18 new reporting/parser/presentation tests); TypeScript and production build pass. Existing large-bundle warning remains.
- Actual React AnalyticsPanel tested in a temporary QA page with explicitly labelled synthetic data: desktop light/dark; 390px layout; 7/30 filtering; metric changes; loading, empty, error and retry. QA controls and data are excluded from the app and commit.
- Local embedded PostgreSQL 17 (PGlite 0.5.16) compiles the exact migration and passes anonymous/missing identity/nonmember/cross-restaurant denial, admin access, zero-filled 7/30 windows, >1000-event totals, future/old exclusions and missing/foreign dish name handling. Minimal fixture reproduces relevant contracts; it is not a full Supabase integration test.
- Hosted integration and signed-in dashboard navigation remain unverified: no migration was deployed, and the local owner session had expired. No production verification claimed.

To repeat isolated SQL checks, install `@electric-sql/pglite@0.5.16` in an ignored temporary directory and run:
`node supabase/tests/owner_analytics.local.mjs <absolute-path-to-pglite/dist/index.js>`.
The fixture/runner must only run against this disposable embedded instance, never a hosted project. Production dependencies are unchanged.
