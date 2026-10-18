# Zaqoota — Food Photography Gallery & Dish Editor Architecture Plan (Revised)

An architectural specification and step-by-step implementation roadmap for reliable cover-photo switching, decoupled storage/database pipelines, secure customer gallery viewing via Edge Functions, and consistent cross-view state synchronization.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The following architectural decisions and corrections are finalized for this revision:
>
> 1. **Logical Photo Set Invariant on Cover Switching**:
>    - The collection of photos for a dish represents a strict mathematical set of unique images.
>    - When Photo B is promoted from gallery to cover: Photo B is copied to `posters`, B's prior `item_photos` record is deleted/reconciled, and former cover Photo A is safely migrated into `item-photos` with an `item_photos` record. No photos are duplicated across cover and gallery, and no photos are lost.
> 2. **Decoupled Non-Atomic Storage and Database Pipeline**:
>    - Storage and database mutations are treated as distinct asynchronous operations with independent error boundaries.
>    - Stage 1 (Storage): Idempotent file uploads/copies using deterministic target paths.
>    - Stage 2 (Database): Sequential table updates (`menu_items`, `item_photos`).
>    - Stage 3 (Post-Commit Reconciliation): Safe cleanup of orphaned records only after database commits succeed. Partial failures retain uploaded files for safe retry.
> 3. **Secure Customer Gallery Authorization (Edge Function)**:
>    - `item-photos` Storage bucket remains **strictly private**.
>    - Custom Edge Function (`public-gallery-urls`) validates that the restaurant is published, the dish is active and belongs to the restaurant, every image belongs to the dish, request/item bounds are enforced, and short-lived signed URLs (15-minute expiration) are issued.
> 4. **Staged Execution**:
>    - The Edge Function backend must be verified before integrating with the customer frontend.
>    - Tasks are strictly partitioned between **Supabase Backend** and **AI Studio Frontend**.

---

## 1. Confirmed Root Causes

### Defect 1: Cover Photo Switching Anomalies (Disappearance & Duplication)
- **Files/Functions**: `src/components/owner/DishModal.tsx` (`handleSubmit`, `handleSetCoverPhoto`, `photos` state).
- **Confirmed Mechanism**:
  1. `menu_items.poster_path` stores a single path in the public `posters` bucket.
  2. `item_photos` stores gallery records in the private `item-photos` bucket.
  3. When an owner promoted gallery Photo B to cover, B was assigned `isCover = true`, leaving former cover Photo A with `isCover = false`. However:
     - Photo A had `existingType = 'poster'` pointing to `posters/`. Because A was not in `item_photos`, it was excluded from gallery updates, causing A to be omitted from the dish entirely upon save.
     - Simultaneously, Photo B's existing row in `item_photos` was left untouched in the database, causing B to exist as both the cover image and a gallery image.
  4. Subsequent saves triggered duplicate `sort_order` collisions because B remained in `item_photos` while also occupying `poster_path`.

### Defect 2: Owner Dashboard Stale/Missing Thumbnails
- **Files/Functions**: `src/components/owner/OwnerDashboard.tsx` (`onDishSaved`), `src/lib/ownerApi.ts`.
- **Confirmed Mechanism**:
  1. `OwnerDashboard.tsx` updated its cards via optimistic client state (`setMenuItems(...)`).
  2. The optimistic object was constructed prior to database transaction finalization or contained cross-bucket paths (`item-photos` path saved into `poster_path`).
  3. `getPosterUrl(poster_path)` resolved to a 404 or private URL, triggering the `<img>` `onError` handler and displaying the "No photo" placeholder.
  4. The dashboard lacked an authoritative database re-fetch step following modal close.

### Defect 3: Customer Gallery Inoperable (Cover Visible, Gallery Unswipeable)
- **Files/Functions**: `src/components/DishPage.tsx` (`allPhotos`, `fetchDishPublicPhotos`), `src/lib/supabase.ts` (`getItemPhotoUrl`).
- **Confirmed Mechanism**:
  1. While `get_public_menu(p_code)` delivers the `photos` metadata array, the underlying files reside in the private `item-photos` bucket.
  2. `getItemPhotoUrl()` attempts to build a public URL (`/storage/v1/object/public/item-photos/...`). For unauthenticated visitors, Supabase Storage returns HTTP 400/403.
  3. In `DishPage.tsx`, every gallery image fails on load, preventing swipe navigation.

---

## 2. Proposed Architecture & Staged Data Flow

### A. Photo Identity State Model (Frontend)

Every photo within `DishModal` is tracked via a deterministic descriptor:
```typescript
export interface ModalPhotoItem {
  id: string;                      // Stable client UUID
  sourceBucket: 'posters' | 'item-photos' | 'local';
  storagePath?: string;            // Relative Storage path
  dbGalleryId?: string;            // public.item_photos.id (if existing gallery record)
  file?: File;                     // Raw file if new upload
  previewUrl: string;              // Signed URL, public poster URL, or blob URL
  isCover: boolean;                // Exactly 1 item has isCover === true
  sortOrder: number;               // Sequential 1-based index (1, 2, 3...)
  uploadStatus: 'idle' | 'uploading' | 'success' | 'failed';
  uploadError?: string;
  isDisplayBroken?: boolean;
}
```

### B. Logical Cover Switching Protocol (A -> B Transition)

Suppose a dish has Cover Photo A and Gallery Photos [B, C]:

```
INITIAL STATE:
  menu_items.poster_path = "A.webp" (in posters)
  item_photos = [
    { id: 101, storage_path: "B.webp", sort_order: 1 },
    { id: 102, storage_path: "C.webp", sort_order: 2 }
  ]

USER ACTION:
  User clicks "Make Cover" on Photo B.

DESIRED FINAL STATE:
  menu_items.poster_path = "B.webp" (in posters)
  item_photos = [
    { id: 103, storage_path: "A.webp", sort_order: 1 },  <-- Migrated former cover
    { id: 102, storage_path: "C.webp", sort_order: 2 }   <-- Preserved gallery photo
  ]
  Total distinct photos: Exactly 3 (A, B, C).
```

### C. Staged, Non-Atomic Execution Pipeline

To avoid data corruption without assuming atomic database/storage transactions:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ STAGE 1: STORAGE TRANSFERS (Idempotent, Non-Destructive)                    │
│ 1. Download B bytes from 'item-photos' -> Upload to 'posters/B_new.webp'    │
│ 2. Download A bytes from 'posters'     -> Upload to 'item-photos/A_new.webp'│
│ 3. Upload any newly selected files to their respective target buckets.      │
│ * NOTE: Old storage files are NOT deleted in this stage.                     │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ (Proceed only if Stage 1 succeeds)
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ STAGE 2: DATABASE RECONCILIATION                                            │
│ 1. Update menu_items.poster_path = 'posters/B_new.webp'.                    │
│ 2. Insert item_photos record for A ('item-photos/A_new.webp', sort_order=1). │
│ 3. Delete item_photos record for B (id: 101).                               │
│ 4. Update sort_order for C (id: 102, sort_order=2).                         │
│ * NOTE: If any DB write fails, retain storage files, flag exact failure,    │
│   and keep modal open for safe retry.                                       │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ (Proceed only after DB commit succeeds)
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ STAGE 3: POST-COMMIT RECONCILIATION & AUTHORITATIVE RELOAD                  │
│ 1. Reload dish & gallery records from Supabase into DishModal state.        │
│ 2. Trigger loadRestaurantMenu in OwnerDashboard.                            │
│ 3. (Optional) Prune unreferenced storage objects during maintenance cleanup.│
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Required Frontend Changes (AI Studio)

### 1. `src/lib/ownerApi.ts`
- **`copyGalleryPhotoToPosters(restaurantId, itemId, galleryPath)`**:
  Downloads image from `item-photos` (via signed URL/download) and uploads to `posters/${restaurantId}/${itemId}/${unique}.webp`.
- **`copyPosterToGalleryPhotos(restaurantId, itemId, posterPath, sortOrder)`**:
  Downloads image from `posters` and uploads to `item-photos/${restaurantId}/${itemId}/${unique}.webp`, then creates record in `item_photos`.
- **`reconcileCoverSwitch(restaurantId, itemId, newCover, oldCover, galleryItems)`**:
  Coordinates Stage 1 and Stage 2 operations with per-step error reporting.
- **`fetchOwnerMenuItemById(restaurantId, itemId)`**:
  Authoritative single-row fetch for post-save synchronization.

### 2. `src/components/owner/DishModal.tsx`
- **Reconciliation Engine**:
  - Maintains strict 1-to-1 mapping between UI thumbnails and database records.
  - Automatically migrates demoted cover photos to the gallery list and removes promoted gallery items from `item_photos`.
  - Enforces strictly consecutive `sort_order` values (1, 2, 3...).
  - Decoupled error boundaries: distinguishes storage upload failures from database update failures.
  - Preserves 3D model selection controls with clear non-functional pipeline status.

### 3. `src/components/owner/OwnerDashboard.tsx`
- **Cache Synchronization**:
  - Update `onDishSaved` callback to await `loadRestaurantMenu(selectedRestaurantId)` after modal save completes.
  - Ensures all dish cards on the dashboard render authoritative cover URLs from Supabase.

### 4. `src/components/DishPage.tsx` & `src/lib/supabase.ts`
- **Secure Gallery Integration**:
  - Add client helper `fetchPublicGallerySignedUrls(pCode, itemId)` that calls the `public-gallery-urls` Edge Function.
  - Populate customer gallery carousel with authenticated signed URLs.
  - Retain public cover photo as the primary fallback if gallery retrieval fails or in offline/demo modes.

---

## 4. Required Supabase / Backend Changes (Supabase Deployment)

### 1. `public-gallery-urls` Supabase Edge Function
- **Path**: `supabase/functions/public-gallery-urls/index.ts`
- **Security & Validation Rules**:
  1. **HTTP Method**: POST with JSON body `{ p_code: string, item_id: string }`.
  2. **Rate Limiting / Bounds**: Limit to max 20 requests per client IP per minute; cap returned photos to 10 per dish.
  3. **Restaurant Verification**:
     ```sql
     select id, is_published from public.restaurants where public_code = p_code and is_published = true;
     ```
     Returns 404/403 if restaurant does not exist or is unpublished.
  4. **Dish Verification**:
     ```sql
     select id, is_available from public.menu_items where id = item_id and restaurant_id = restaurant.id and is_available = true;
     ```
     Returns 404 if dish does not belong to the published restaurant or is unavailable.
  5. **Gallery Photo Scoping**:
     ```sql
     select id, storage_path, sort_order from public.item_photos where item_id = item_id and restaurant_id = restaurant.id order by sort_order asc limit 10;
     ```
  6. **Short-Lived Signed URLs**:
     Uses Supabase service role client to generate signed URLs expiring in **900 seconds (15 minutes)**:
     ```typescript
     const { data } = await supabaseAdmin.storage
       .from('item-photos')
       .createSignedUrls(paths, 900);
     ```
  7. **Response Payload**:
     ```json
     {
       "photos": [
         { "id": "uuid", "sort_order": 1, "url": "https://...signedUrl..." }
       ]
     }
     ```

### 2. Legacy Data Cleanup Migration (Supabase SQL Editor)
```sql
-- Fix legacy duplicate sort_order values for existing dishes
with ranked as (
  select
    id,
    row_number() over (partition by item_id order by sort_order, id) as new_order
  from public.item_photos
)
update public.item_photos ip
set sort_order = ranked.new_order
from ranked
where ip.id = ranked.id;
```

---

## 5. Implementation Stages & Verification Order

### Stage 1: Legacy Data Migration & Backend Edge Function (Supabase Backend)
- **Task 1.1**: Run SQL migration in Supabase SQL editor to normalize duplicate `sort_order` values.
- **Task 1.2**: Deploy `public-gallery-urls` Edge Function to the Supabase project.
- **Task 1.3 (Standalone Backend Test)**: Test Edge Function using `curl` with:
  - Valid published code + available dish ID (returns 200 with signed URLs).
  - Unpublished restaurant code (returns 403/404).
  - Dish belonging to a different restaurant (returns 404).
  - Unavailable dish (`is_available = false`, returns 404).

### Stage 2: Photo Transfer & Reconciliation Engine (Frontend)
- **Task 2.1**: Implement `copyGalleryPhotoToPosters`, `copyPosterToGalleryPhotos`, and `reconcileCoverSwitch` in `src/lib/ownerApi.ts`.
- **Task 2.2**: Refactor `DishModal.tsx` state management to enforce logical photo set uniqueness during cover switching.
- **Task 2.3**: Implement staged non-atomic save workflow with safe partial-failure retry in `DishModal.tsx`.
- **Task 2.4**: Connect authoritative database re-fetch in `OwnerDashboard.tsx`.

### Stage 3: Customer Gallery Integration (Frontend)
- **Task 3.1**: Integrate Edge Function call in `src/lib/supabase.ts` and `DishPage.tsx`.
- **Task 3.2**: Verify swipeable touch gestures, slide counter, and fallback handling.

### Stage 4: End-to-End Testing & Build Verification
- **Task 4.1**: Execute comprehensive manual E2E test protocol (detailed below).
- **Task 4.2**: Run `npm run lint` and `npm run build`.

---

## 6. End-to-End Test Protocol

### Test Case 1: Cover Switching Integrity (A -> B -> C)
1. Open dish with Cover A and Gallery [B, C].
2. Click "Make Cover" on Photo B.
3. Save dish.
4. **Verification**:
   - Dish cover in owner dashboard displays Photo B.
   - Reopen DishModal: exactly 3 photos appear (Cover: B; Gallery: A, C).
   - Verify `item_photos` table has exactly 2 records with `sort_order` 1 and 2. No duplicate of B.

### Test Case 2: Partial Failure & Idempotent Retry
1. Simulate network failure during database update after storage upload.
2. Verify error banner specifies the exact failed operation.
3. Click "Retry".
4. **Verification**:
   - Previously uploaded storage files are reused without re-uploading duplicate files.
   - Subsequent save succeeds and synchronizes database state.

### Test Case 3: Customer Gallery Anonymous Access
1. Open customer menu URL `/m/:public_code/item/:dish_id` in an incognito/unauthenticated browser.
2. **Verification**:
   - Cover photo renders immediately via public `posters` URL.
   - Additional gallery photos render smoothly via short-lived signed URLs.
   - Swiping left/right advances photos with smooth transition.
   - Slide counter accurately reflects total photo count.

### Test Case 4: 3D/AR Asset Coexistence
1. In `DishModal`, select GLB and USDZ files alongside multiple photos.
2. Save dish.
3. **Verification**:
   - Photo pipeline completes normally.
   - 3D file pickers retain their explicit "Pipeline Pending" notices without interfering with photo storage.
