# Zaqoota - Project State

## Status
- **Current Phase**: Phase 2B — Multiple Food Photos + Unified Dish Editor
- **Last Updated**: 2026-10-13
- **Stack**: React 19 + Vite 8 + Tailwind CSS v4 + @supabase/supabase-js + Google `<model-viewer>`
- **Architecture**: Frontend-only SPA. Public customer menu reads via `get_public_menu(p_code)` RPC. Authenticated owner portal accesses verified schema tables (`restaurant_members`, `restaurants`, `categories`, `menu_items`, `item_photos`) under RLS policies. Storage uploads target public `posters` bucket for cover photos and `item-photos` bucket for gallery photos with paths scoped to `${restaurant_id}/${item_id}/${unique_file_name}.${ext}`. Self-serve restaurant creation calls verified RPC `public.create_restaurant(p_name, p_slug)`.

## Verified Supabase Schema & RPCs
- `restaurant_members`: `restaurant_id`, `user_id`, `role`
- `restaurants`: `id`, `name`, `public_code`, `currency`, `logo_path`, `is_published`
- `categories`: `id`, `restaurant_id`, `name`, `sort_order`
- `menu_items` (NOT `items`): `id`, `restaurant_id`, `category_id`, `name`, `description`, `price`, `is_available`, `sort_order`, `poster_path`, `model_status`, `active_model_id`
- `models`: `id`, `restaurant_id`, `item_id`, `glb_path`, `usdz_path`, `review_status`, `version` (3D paths live here, linked by `active_model_id` or `item_id`, NOT columns on `menu_items`)
- `item_photos`: `id`, `restaurant_id`, `item_id`, `storage_path`, `sort_order`
- Buckets: `branding`, `item-photos`, `posters`, `models`, `menu-assets` (no `logos` bucket; logos resolve to `branding`)
- RPC: `public.create_restaurant(p_name text, p_slug text) -> uuid` (inserts into `restaurants` and assigns caller in `restaurant_members` with `role='owner'`)

## Implemented Features
1. **Public Customer Menu (`/m/:code` & `/m/:code/item/:id`)**:
   - Reads exclusively via `supabase.rpc('get_public_menu', { p_code: code })`.
   - Explicit `/m/demo` route loads mock data; all other codes query live Supabase.
   - Sticky category navigation bar with >= 44px tap targets.
   - Item cards with photo fallback, price, and "3D" badge shown only when `glb_path` is present.
   - Photo-first dish page with on-demand Google `<model-viewer>`.
   - Dish details open in a centered, responsive native dialog over a blurred menu backdrop (`DishDetailsModal.tsx` and `DishDetails.tsx`). Desktop uses a two-column layout; phones use an internally scrolling single column with a persistent close control.
   - Direct `/m/:code/item/:id` links and browser Back/Forward remain supported. Closing restores menu position and focus; search, layout choice, and local selections are preserved. Escape and backdrop dismissal are supported, with native modal focus containment and background scroll locking.
   - Swipeable dish photo gallery (`DishDetails.tsx`) featuring touch gestures, left/right navigation arrows, slide count indicator, thumbnail dots, and 3D toggle.
   - Supported Google model-viewer AR activation via `activateAR()` and slotted `ar-button` without hardcoded timeouts.
   - Event logging (`menu_open`, `item_view`, `ar_start`, `ar_failed`) with duplicate prevention.
   - Separated customer error states (404, missing env vars, offline/connection error, RPC issue).
2. **Owner Mode & Authentication (`/login`, `/signup`, `/owner`)**:
   - **Owner Signup (`/signup`)**: Email, password, confirm password form creating accounts via `supabase.auth.signUp()`.
   - **Email Confirmation Handling**: If Supabase requires email verification, displays a dedicated check-inbox screen with direct links. If auto-confirmed, redirects straight to `/owner`.
   - **Password Recovery**: "Forgot password?" modal triggered from `/login` using `supabase.auth.resetPasswordForEmail()`.
   - **Owner Login (`/login`)**: Email/password sign-in with bi-directional navigation between login and signup.
   - **Protected Route Guard**: Unauthenticated visits to `/owner` redirect to `/login`. Authenticated visits to `/login` or `/signup` redirect to `/owner`.
   - **Self-Service Restaurant Creation**:
     - Automatically presents "Create Your Restaurant" onboarding when an authenticated user has no restaurants.
     - Natural slug editing: suggested from name, never overwritten once customized, explicit user review and click required.
     - Calls verified `supabase.rpc('create_restaurant', { p_name, p_slug })`.
     - Automatically refreshes `restaurant_members` and switches to the newly created restaurant upon creation.
     - Clearly labeled as "Add Another Restaurant" in the header and creation modal.
   - **Category Management**:
     - Prominent "Add Category" button always visible in the dashboard actions bar.
     - Dedicated zero-category empty state with "Add Your First Category" action.
     - Create, rename, and delete categories using `categories` table columns (`id`, `restaurant_id`, `name`, `sort_order`).
     - Safe category deletion modal with dish count warning and explicit confirmation checkbox before deletion to prevent accidental loss of data.
   - **Dish Management**:
     - "Add Dish" button activates once at least one category exists.
     - Quick "Add Dish" shortcut on each category section pre-selecting that category.
     - Full dish details editor (`name`, `description`, `price`, `category_id`).
     - Real-time `is_available` toggle on `menu_items` with immediate optimistic UI updates and error recovery.
   - **Menu Publication Controls (`restaurants.is_published`)**:
     - Prominent publication status banner in the dashboard header and main view showing **Published (Live)** or **Draft (Unpublished)**.
     - **Prerequisites Enforcement**: Menu publication is guarded; requires at least 1 category AND at least 1 available dish before the "Publish Menu" button activates.
     - Dedicated `PublishStatusModal` requiring explicit confirmation before publishing or unpublishing.
     - Updates `restaurants.is_published` via standard Supabase client under the authenticated owner's RLS permissions without bypassing security.
     - Displays the live customer menu URL using the restaurant's actual `public_code` (`/m/:public_code`, NOT its slug).
     - Includes one-tap "Copy Link" and "View Live Menu" actions opening `/m/:public_code` in a new tab.
   - **Phase 2B: Multiple Food Photos & Unified Dish Editor**:
     - **Multi-File Image Selection**: File picker with `multiple` supporting JPG, PNG, and WebP (up to 5 MB per file).
     - **Client-Side Validation & Live Previews**: Previews all selected photos with format, size, and readiness indicators.
     - **Cover Photo Designation**: Allows owners to choose any photo in the collection as the primary cover photo (`menu_items.poster_path`).
     - **Reordering & Removal**: Drag/move controls (Move Left/Right, Order #) and removal with automatic fallback cover selection.
     - **Storage & Schema Mapping**:
       - Cover photo uploaded to `posters` bucket under `${restaurant_id}/${item_id}/${unique_name}.${ext}` and linked to `menu_items.poster_path`.
       - Gallery photos uploaded to `item-photos` bucket under `${restaurant_id}/${item_id}/${unique_name}.${ext}` and registered in `item_photos` table (`id`, `restaurant_id`, `item_id`, `storage_path`, `sort_order`).
     - **Single-Click Unified Save Pipeline**:
       - Saves dish record first internally to obtain or preserve `item_id`.
       - Uploads cover photo and gallery photos in sequence with live status updates.
       - Prevents double-clicking through `isSaving` mutex.
     - **Error Resilience & Selective Retry**:
       - If an upload fails, successfully uploaded files are safely preserved.
       - "Retry Failed" action specifically retries only failed files without duplicate uploads.
     - **3D / Augmented Reality Section**:
       - Unified editor includes separate file pickers for GLB (`.glb`) and optional USDZ (`.usdz`).
       - Transparently communicates that direct browser upload to `models` bucket is disabled for security and that actual model uploads require the backend validation pipeline. Does not fake uploads.
   - **Responsive Polish & Usability**:
     - Stacked action layout and responsive grid buttons for mobile screens from 360px without horizontal overflow.
     - Minimum 44px tap targets across all interactive buttons.
     - Multi-restaurant dropdown gracefully truncates on small phone viewports.
   - **Dish Photo Gallery Audit & Fixes**:
     - Strict Bucket Isolation: menu_items.poster_path strictly references objects in the public posters bucket; gallery photos strictly reference objects in the item-photos bucket.
     - Physical Copy on Cover Promotion: copyGalleryPhotoToPosters downloads bytes from item-photos and uploads them into posters under ${restaurant_id}/${item_id}/${unique}.${ext} before updating poster_path. Never copies path strings across buckets without copying the actual file.
     - Preserve Previous Cover: Previous cover photo in menu_items.poster_path is preserved until replacement upload and database write succeed.
     - Unique Sequential Sort Order: Gallery photos are assigned unique sequential values (1, 2, 3...) across both new and existing items, eliminating duplicate sort_order = 1.
     - Unlinking Protection: Uploaded files are not marked as successfully linked until the database update succeeds.
     - Authoritative Database Reload: DishModal and OwnerDashboard reload fresh database records (fetchOwnerMenuItemById, fetchDishGalleryPhotos, fetchOwnerMenuItems) following save operations.
     - Signed URL Fallback: Proactive authenticated signed URL resolution for existing photos in item-photos bucket, eliminating broken images and 'private read pending' states for owners.

## Security & Architecture Rules Enforced
1. **RLS-Scoped Queries & Storage**:
   - Operations on `categories`, `menu_items`, `item_photos`, and `restaurants` strictly query and filter by `restaurant_id` / `id` under active RLS policies.
   - Storage upload operations target only the `posters` and `item-photos` buckets under the owner's `restaurant_id/` path prefix.
   - Browser client does NOT write directly to the `models` bucket.
2. **No Direct Membership Writes**:
   - Creation is delegated entirely to the `create_restaurant` RPC.
3. **No Secret Keys**:
   - Operates with `VITE_SUPABASE_ANON_KEY` and authenticated user session.

## Required Supabase Migration (For Public Customer Gallery Access)
The `posters` bucket is currently `public: true`, but the `item-photos` bucket is `public: false` (private).
For anonymous visitors on public customer menus (`/m/:public_code`) to render gallery photos:
```sql
-- 1. Update item-photos bucket to public (matching posters and branding)
update storage.buckets
set public = true
where id = 'item-photos';

-- 2. Ensure public SELECT access on storage.objects for item-photos
drop policy if exists "Allow public read on item-photos" on storage.objects;
create policy "Allow public read on item-photos"
on storage.objects for select
to public
using (bucket_id = 'item-photos');

-- 3. Allow public SELECT on public.item_photos table for published restaurant items
drop policy if exists "Allow public read on item_photos" on public.item_photos;
create policy "Allow public read on item_photos"
on public.item_photos for select
to anon, authenticated
using (
  exists (
    select 1 from public.restaurants r
    where r.id = item_photos.restaurant_id
    and r.is_published = true
  )
);

-- 4. Transactional RPC for atomic cover switching and gallery reconciliation:
create or replace function public.reconcile_dish_photos(
  p_restaurant_id uuid,
  p_item_id uuid,
  p_new_poster_path text,
  p_promoted_gallery_id uuid default null,
  p_demoted_storage_path text default null,
  p_gallery_orders jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_user_id uuid;
  v_is_member boolean;
  v_new_gallery_id uuid;
  v_item record;
begin
  -- 1. Security Check: verify authenticated caller is owner/member of restaurant
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Authentication required.';
  end if;

  select exists(
    select 1 from public.restaurant_members
    where restaurant_id = p_restaurant_id
    and user_id = v_user_id
  ) into v_is_member;

  if not v_is_member then
    raise exception 'Access denied: not a member of this restaurant.';
  end if;

  -- 2. Verify dish belongs to this restaurant
  if not exists(
    select 1 from public.menu_items
    where id = p_item_id
    and restaurant_id = p_restaurant_id
  ) then
    raise exception 'Dish not found for this restaurant.';
  end if;

  -- 3. Update cover photo in menu_items
  update public.menu_items
  set poster_path = p_new_poster_path
  where id = p_item_id
  and restaurant_id = p_restaurant_id;

  -- 4. Reconcile promoted gallery photo:
  -- If a gallery photo was promoted to cover, remove its old gallery record
  if p_promoted_gallery_id is not null then
    delete from public.item_photos
    where id = p_promoted_gallery_id
    and item_id = p_item_id
    and restaurant_id = p_restaurant_id;
  end if;

  -- 5. Preserve demoted previous cover:
  -- If previous cover was copied to item-photos, insert it into item_photos
  if p_demoted_storage_path is not null and p_demoted_storage_path <> '' then
    insert into public.item_photos (
      restaurant_id,
      item_id,
      storage_path,
      sort_order
    ) values (
      p_restaurant_id,
      p_item_id,
      p_demoted_storage_path,
      1
    )
    returning id into v_new_gallery_id;
  end if;

  -- 6. Reconcile and update sequential unique sort_order across all gallery records
  if jsonb_array_length(p_gallery_orders) > 0 then
    for v_item in select * from jsonb_to_recordset(p_gallery_orders) as x(id uuid, sort_order int)
    loop
      update public.item_photos
      set sort_order = v_item.sort_order
      where id = v_item.id
      and item_id = p_item_id
      and restaurant_id = p_restaurant_id;
    end loop;
  end if;

  return jsonb_build_object(
    'success', true,
    'new_poster_path', p_new_poster_path,
    'new_gallery_id', v_new_gallery_id
  );
end;
$$;
```

## Stage 3A: Manual 3D Model Uploads & Publication
- **Storage Bucket**: Public `models` bucket (50 MB limit).
- **Paths**: `${restaurant_id}/${item_id}/${clean_filename}_${unique_suffix}.glb` and `${restaurant_id}/${item_id}/${clean_filename}_${unique_suffix}.usdz`.
- **Backend RPC**: `public.publish_dish_model(p_restaurant_id uuid, p_item_id uuid, p_glb_path text, p_usdz_path text DEFAULT NULL)`.
  - Returns: `{ success: true, model_id: uuid, glb_path: text, usdz_path: text }`.
  - Links model to `menu_items.active_model_id` and registers record in `models` table.
- **Client Implementation (`DishModal.tsx` & `ownerApi.ts`)**:
  - Validates `.glb` (required) and `.usdz` (optional) extensions and the strict 50 MB file size limit before upload.
  - Uploads files with the authenticated owner session to the `models` bucket with unique, collision-resistant filenames.
  - Calls `publish_dish_model` exactly once to activate the model.
  - Never calls `review_model` or inserts directly into `models` table.
  - Displays real-time upload progress, explicit error messaging, and success confirmations while disabling inputs to prevent duplicate submissions.
  - Disallows 3D uploads on unsaved new dishes until the dish is first created in Supabase (with clear guidance).
  - Authoritatively reloads saved model and dish info from Supabase via `fetchDishActiveModel` and `fetchOwnerMenuItemById`.
  - Displays published 3D model status card with direct links to inspect the GLB and USDZ files.
  - Preserves all working dish photo functionality, cover switching, and customer gallery features.

## Untested Behavior
1. **Live Browser 3D File Upload Execution**:
   - Requires an authenticated owner session in a live browser to upload actual multi-megabyte GLB and USDZ files to the `models` bucket and verify Storage RLS write policies.
2. **Physical Phone AR Projection**:
   - Requires testing with WebXR/Quick Look on physical iOS and Android smartphones.


## Stage 5 — Restaurant Essentials (Planned)
- Add a restaurant-owner Delete Dish action with explicit confirmation  and dependency-aware cleanup for that dish’s own photos and 3D model assets. Preserve shared assets and unrelated records. This requirement is planned and not implemented.

## Stage 1 — Live verification update (2026-11-07)

**Status: initial backend/security audit recorded; Stage 1 exit gate remains open.**

- Full evidence and remaining acceptance checks: [Stage 1 audit](docs/STAGE_1_BACKEND_SECURITY_AUDIT.md). This dated audit supersedes historical backend/security claims elsewhere in this document.
- Read the local draft SRS/product plan and pulled latest `main` before creating `feature/stage-1-backend-security-verification`. Existing local document edits were preserved.
- Inspected live `zaqoota-storage` schema, 12 RLS-enabled public tables, policies, table/column grants, function definitions, five Storage buckets, gallery Edge Function source, advisors, and aggregate logs. Captured sanitized metadata under `docs/stage-1/`; this is audit evidence, not a restore-ready migration baseline.
- Anonymous API reads and owner/non-member read simulations passed. Actual owner login, two-tenant write isolation, uploads/publication/password recovery, and draft/archived/unavailable fixture tests remain staging acceptance work.
- Verified the published menu and dish deep link render and survive reload on `https://zaqoota-app.vercel.app`. Public gallery signing works and the gallery bucket remains private. No production schema, policy, function deployment, restaurant, user, or asset changes were made. Normal gallery rate counters and browser analytics may be recorded.
- **Do not apply the historical "Required Supabase Migration" SQL above:** public gallery access already uses signed URLs from `public-gallery-urls`. Making all gallery objects public would weaken the current boundary; the actual reconciliation RPC is also more defensive than that historical sample.
- **Corrected model-upload assumption:** current source and live policy allow authenticated owner/staff browser uploads to the public `models` bucket, followed by `publish_dish_model`. The RPC checks paths/extensions/object sizes and auto-approves; a trusted binary-content validation pipeline was not found.
- Pilot follow-ups include missing archived-dish filtering in the gallery function, model approval/content validation, public media lifetime on unpublish, stale local selection reconciliation, branding size mismatch, table-label analytics mismatch, helper grants, Auth hardening, retention, and backend migration recovery. Each fix should use a separate `fix/` branch from latest `main`.
- TypeScript, all 64 existing regression tests, and the production build passed. Large bundle warning remains. Physical Android/iPhone AR, weak-network behavior, durable custom-domain choice, and printed QR verification remain open.

## Stage 1 — Implementation and live verification (2026-11-08)

**Current execution status: scoped fixes implemented and verified; pilot sign-off remains open.** See [implementation status](docs/STAGE_1_IMPLEMENTATION_STATUS.md) for branch heads, deployment evidence and the remaining gates. This update supersedes historical security/Storage claims above.

- Independent fixes were pushed to separate `fix/` branches from latest `main`. Combined source is on `feature/stage-1-integration-preview`. Only the private-model change was explicitly approved and merged through PR #18 (`0068251`); other source branches remain available for review.
- Private gallery/model authorization now excludes draft menus, unavailable/archived dishes and wrong-restaurant assets. The shared `models` bucket was made private only after the signed-link frontend was merged, deployed and verified. GLB/USDZ signing, owner inspection and public-URL denial passed real fixture checks. Photos remain usable if model authorization fails.
- The existing model approval workflow is unchanged; binary-content validation/new review steps remain deferred. Signed delivery is not DRM. Public logos and cover images retain known-link persistence. Existing large GLBs need optimized customer copies and device/accuracy checks before mobile performance can be certified.
- Branding Storage accepts 5 MiB, matching frontend validation. Archived-gallery visibility, helper ACLs, text-safe table analytics and immutable restaurant codes were applied in the testing project. Stale-selection reconciliation and canonical QR UI are in the combined preview source.
- Owner-approved analytics policy is installed: new detailed events retain 12 months; daily/monthly aggregate counts persist; new media counters expire after 24 hours at daily cleanup; initial 240 events/restaurant/minute is configurable and dropped events are counted. All pre-existing detail/counter rows are protected. Schedule is daily 07:00 Karachi; first scheduled execution is not yet observed.
- Approved Auth Site URL/callback corrections are saved and persisted after reload. Disposable-account recovery API checks passed. Real signup/reset email delivery and browser email-click flows still require a controlled mailbox; leaked-password protection remains Pro-only on the current Free project.
- Combined validation passed: TypeScript, 94 tests, production build and 20 public smoke checks. All disposable users/restaurants/assets were cleaned up, original business-record counts were preserved, and the temporary fixture broker is disabled (HTTP 410).
- Recovered 21 applied SQL migrations and verified their integrity in an empty preparation workspace. Clean database replay, Auth/Storage restore, real Android/iPhone AR, weak-network tests, printed QR scans and a final domain decision remain open. No online ordering or payment was added.
