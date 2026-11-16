# Performance sprint — 17 November 2026

## Status and boundaries

Source changes are on `fix/media-performance-staging`, based on freshly fetched main `ca415ee4ae656cb0ad5e131d3de39ea56920102d`. The frozen production runtime remains `93db1a96f19299166d65208a110f16e446d99558`. No production deployment, Storage replacement, SQL migration, credential change, paid upgrade, source merge or Corporate Lemon change occurred.

The founder explicitly approved **staging-only instrumentation, passing media optimization and bounded 10/50-visitor tests** after the initial no-deployment instruction. Supabase staging `xhmjsqpegnmexqasjuvr` now runs model/gallery **v5**; instrumentation-only baseline was v4. Existing `verify_jwt:false` is unchanged: handlers still enforce their visitor-session/IP authorization. No production function was deployed. Frontend changes are built and browser-tested locally against staging, **not hosted**. Image/model copies are unpublished.

The November16 [audit](HOSTING_AUDIT_2026-11-16.md) remains the historical baseline. This PR brings forward its evidence and the completed release ledger because main's prior continuity files still described the pre-release approval gate. It does not repeat or authorize that release. [Portable sprint evidence](../ai/evidence/2026-11-17-performance.json).

## Authorization root-cause analysis

Confirmed avoidable overhead: each model request performed admission RPC → restaurant lookup → dish lookup → active-model lookup → Storage signing, **five sequential backend calls**. Gallery used admission → restaurant → dish → photos → signing, also five. The handlers execute near Pakistan in Mumbai by default, while the database is in Seoul. Each sequential request adds transport/API queueing and database work.

Staging-only `Server-Timing` now separates the admission RPC, table lookups, Storage signing and total handler duration. It never logs input bodies, raw IPs, tokens, paths or signed URLs, and is enabled only when the server's Supabase URL exactly matches staging. Production takes the original unwrapped path.

At 50 visitors before optimization, model handler duration p95 was **9,095 ms**, while Edge-local remainder p95 was **7 ms**; admission RPC p95 reached **7,041 ms**, restaurant lookup **6,875 ms**. These per-stage percentiles come from different requests and must not be added together. The delay is principally at the backend-call boundary, rather than local JavaScript or model-file transfer. This workload did not download models.

Cumulative PostgreSQL statement observations showed an admission statement mean **2.906 ms**, max **225.341 ms**, and session statement mean **5.108 ms**, max **149.582 ms**. These are historical aggregate statements, not a synchronized profiler for each measured request. They suggest the multi-second RPC duration is not explained by SQL execution alone. Gateway/pool waiting, Edge-to-backend transport and runtime startup remain possible contributors; **their precise contributions are unresolved**. The shared-IP counter row is a real serialization point in source, but no measurement establishes it as the dominant multi-second cause. Do not claim a proved database-lock bottleneck.

Session validation and rate checks execute together inside `admit_traffic_media`; the header measures their combined RPC, not separate pure-SQL durations. Complete separation would require further controlled database/profiler instrumentation. Request duration outside the handler includes transport, gateway waiting, startup and response processing; it cannot be labelled pure network latency. No CPU/RAM or continuously sampled pool-wait graph was obtained.

The supported regional invocation experiment forced Seoul. Signing p95 improved from **528 ms to 39 ms**, but full-workload p95 changed **12.00 → 12.15 seconds**. Region pinning was therefore **not implemented**. Explicit region pinning also removes automatic regional failover; see [Supabase regional invocation guidance](https://supabase.com/docs/guides/functions/regional-invocation).

### Implemented change

Model lookup uses one PostgREST query with inner relationships bound to the existing **composite** `menu_items_active_model_fk`, plus the restaurant FK. This preserves restaurant + dish + active approved model binding in one SQL snapshot. Publication, availability, archive state, approval and Storage path-prefix validation remain enforced. Admission still runs first and is unchanged.

Gallery combines restaurant and visible-dish lookup, then retains its tenant-scoped ordered photo query and private signing. Model calls fall **5 → 3**, gallery **5 → 4**. There is no authorization cache, new RPC/migration, quota increase or skipped check.

## Equivalent staging comparison

Location: user-confirmed Faisalabad, StormFiber home Wi-Fi; no actual cellular/device performance claim. Same synthetic stage-a menu, staging frontend HTML, menu RPC, new visitor session, menu-open event, model admission and gallery admission. One finite 10-visitor and one finite 50-visitor wave per implementation, minute spacing, automatic abort on errors/429 or a visitor above 14 seconds, hard request budget, no model bulk downloads. Automatic Mumbai routing used for the before/after comparison. The fixture is smaller than production content.

| Measure | Instrumented baseline | Joined lookups | Observation |
|---|---:|---:|---|
| 10 visitors, full workload p50 | 7.56 s | 5.46 s | Small-wave median only |
| 50 visitors, full workload p50 | 10.24 s | 9.08 s | 11% lower |
| 50 visitors, full workload p95 | 12.00 s | 10.03 s | 16% lower; still too slow |
| 50 model authorization p50 / p95 | 6.82 / 9.60 s | 3.21 / 5.99 s | p95 38% lower |
| 50 gallery authorization p50 / p95 | 5.66 / 9.15 s | 5.52 / 7.34 s | p95 20% lower |
| Model Edge-total p95 | 9.09 s | 5.55 s | File transfer excluded |
| Gallery Edge-total p95 | 8.90 s | 5.82 s | File transfer excluded |
| Workload HTTP success | 100% | 100% | No 429/5xx/transport failures |

Baseline/routing experiment used 720 requests; optimized comparison 360. These are finite synthetic HTTP bursts, not sustained capacity or real rendering phones. One pair is promising evidence, **not a statistically established performance guarantee**. Cold-start/order/network effects remain. No 100 or 1,000-concurrent test was attempted. The old incomplete 100-heavy wave was not repeated. The November16 production 8.50 MB download median of 2.53 seconds is historical; no new original-versus-candidate download speed is claimed.

Residual bottleneck: optimized admission RPC p95 remained **3.62 s for models / 5.04 s for galleries**, with substantial lookup waiting as well. Reducing calls helps, but does not establish commercial peak capacity. Collect provider request/pool telemetry during a bounded repeat before any larger-scale claim; [Supabase observability reports](https://supabase.com/docs/guides/observability/reports) describe available signals.

## Oversized image: preserved original and derivatives

Identified poster: the public image used by dish `bf977e03-add4-498b-a5bd-b9107fdbf827`, file `1791926067364-ux8f8z4.png`. Original **2500 × 2500, 1,595,963 bytes**; SHA-256 `5b2e28064b7b1c7e646f042de680a0ea5146870496589a821fef1991fd80a710`. It was fetched read-only and kept locally. Response was cache **HIT**, `public,max-age=3600`.

| Derivative | Bytes | Reduction |
|---|---:|---:|
| 320px WebP / AVIF | 36,216 / 18,885 | 97.7% / 98.8% |
| 640px WebP / AVIF | 97,650 / 51,762 | 93.9% / 96.8% |
| 960px WebP / AVIF | 170,408 / 91,000 | 89.3% / 94.3% |

WebP quality82 and AVIF quality55 retain alpha and composition. Viewed side by side at 400px, overall food colors and presentation remain very similar; fine sesame/wood texture is slightly softer. Alpha-composited RGB PSNR at 640px is 33.71 dB WebP / 33.44 dB AVIF, a technical indicator rather than human/device approval. Recommend WebP fallback and optional AVIF in a future responsive `picture`/`srcset` publication, with 320/640/960 widths chosen by rendered width/DPR. **No current menu URL or image component was replaced.** Derivative cache behavior is unverified until a separately approved staging upload; local conversion cannot prove CDN behavior.

Local files under `.model-artifacts/performance-20261117/`: `poster-original.png`, `poster-{320,640,960}.{webp,avif}`, `poster-comparison.png`, `image-results.json`. They are outside Git to avoid committing media copies; the tracked evidence preserves dimensions, sizes and hashes. Originals and live URLs remain intact.

## GLB findings

Representative source `.model-artifacts/burger-pilot.glb` matches the previously measured production model hash `de480fe78b28e10edf9deba5b418485dd5f4d81158e1203cec9723e562c62281`, **8,500,524 bytes**. It has three embedded 1024px PNG textures and no required Draco/Meshopt extension. Repacked lossless candidate: **8,270,132 bytes**, saving **230,392 bytes / 2.71%**.

Decoded pixel hashes for all three texture images match exactly. Every non-image buffer view, all accessors, scene nodes and materials match. Geometry, dimensions and scale are unchanged. An initial encoder default produced palette quantization and failed pixel equality; it was rejected. Explicit non-palette PNG encoding passed. Only the passing candidate is the reported lossless result.

This saving alone does not justify replacing a working live model today. Geometry simplification, lossy diffuse compression or texture resizing may save more, but need UV/material, appearance and device validation. Do not apply lossy normal/material-map conversion casually. New compression extensions require decoder/Android/iPhone checks. No such compatibility change, scale correction, model publication or Android AR acceptance was performed. The known too-large AR presentation remains a separate issue. Candidate remains private/local, not in Git or public hosting.

## Frontend delivery

Removed global eager model-viewer import. The existing opened-dish delivery hook now starts a shared lazy viewer import alongside authorization, sets URLs only when the runtime is ready, and uses existing generation/cancellation and retry/error handling. Photo-only dishes do not load it. AR remains explicit; no camera auto-launch. Authorization timing excludes the parallel chunk load. Pilot preview loads its viewer in its own lazy route. Owner login/signup/dashboard/reset screens are also separate chunks.

| Local production build, same staging public configuration | Before | After |
|---|---:|---:|
| Initial JavaScript, decoded (including shared runtime) | 1,835,604 bytes | 541,006 bytes |
| Initial JavaScript, local gzip | 495,118 bytes | 151,041 bytes |
| Initial JavaScript, local Brotli | 401,553 bytes | 129,220 bytes |

Initial gzip bytes fall **69.5%**. These use the same local compressor and build environment; they are not observed provider transfer totals and do not imply a measured LCP gain. The deferred model-viewer chunk remains about 1.02 MB decoded and still triggers a large-chunk build warning; it is no longer needed by the initial menu. Browser cache-header changes were not made. HTML/deployment configuration and preview isolation guards are unchanged.

## Verification and publication gate

- Local type check and full application regression suite passed; final test counts and PR/commit are recorded in the handoff. No database schema changed.
- Fourteen hosted staging security assertions passed: own dish, foreign dish/restaurant denial, missing/forged session denial, signed fixture file validity, unsigned private-file denial, replay idempotency, 12-model/client cap, 13th request429, gallery independence and another same-IP diner allowed. Only synthetic records/counters/events were created; no production traffic used in these new tests.
- Local built frontend at `http://127.0.0.1:3002` against staging: menu displayed, dish details remained usable during preparation, single AR action became ready, inline3D and deep-link refresh worked, lazy owner sign-in screen appeared. No authenticated owner/Admin session or physical Android/iPhone test was performed in this sprint. No new LCP/INP benchmark or image/model candidate rendering/device approval is claimed.
- Vercel dashboard reloaded: “Don't build anything”, `exit 0`. Cloudflare dashboard: production automatic disabled, previews None; editor cancelled without save. Cloudflare still identifies serving deployment `287e6eaa-38d5-4656-8f94-5bd77e11ff2d` / source93db1a9. No new hosting build or promotion was requested.

Reusable bounded tools: `scripts/performance/media-benchmark.mjs STAGING_PUBLIC_CONFIG OUTPUT_JSON [--routing]`, `security-check.mjs STAGING_PUBLIC_CONFIG OUTPUT_JSON`, and `inspect-glb.mjs INPUT_GLB OUTPUT_DIRECTORY SHARP_ENTRY`. Network tools hard-check the staging hostname, never print keys/tokens, cap traffic and do not deploy. The GLB tool requires the isolated pinned sharp0.35.5 entry, not an application dependency. Running any network benchmark still requires a safe test window; tools are not authorization for larger traffic.

**One next action:** approve one isolated Cloudflare staging frontend preview of this reviewed branch, pointing only to staging, for authenticated route and physical-device regression checks. Keep production, media publication and both automatic-build holds unchanged. Then decide whether the measured backend changes are ready for a separate production release.


Draft review: [PR46](https://github.com/arsaluser-01/zaqoota-app/pull/46), implementation commit82225809f32040cfd154c88bbca93f3d4f0c6baf. Application CI43951283811 and continuity CI43951283773 passed. Local39 test files/222 tests, type check, production build and6 continuity test groups passed. PR remains unmerged; later documentation-only commits do not replace the frozen production runtime.
