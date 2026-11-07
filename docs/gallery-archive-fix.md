# Archived gallery visibility

Branch: `fix/gallery-archive-visibility`. The restored Edge Function source retains the existing public endpoint, private `item-photos` bucket, 900-second links, and rate-limit RPC. It now requires `is_archived = false` before looking up photos or signing anything.

Deploy `supabase/functions/public-gallery-urls/index.ts` to staging as the existing `public-gallery-urls` function with JWT verification disabled (matching production's deliberate public-menu endpoint). Do not change bucket visibility or client table grants. Test published, draft, unavailable, archived, wrong-restaurant and expired-photo requests there before promoting the function to production. The six local handler tests use fixtures and are not live RLS/Storage proof. No hosted function was deployed by this change.
