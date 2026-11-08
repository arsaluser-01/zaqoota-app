# Pilot model publication — 9 November 2026

## Current scope

The owner deferred the hosted automatic optimization worker and rejected a dependency on their computer. No worker, job queue, paid infrastructure or processing migration is being deployed. The uncommitted queue draft was removed. Browser-side optimization is a **future feasibility task**, not an implemented capability; evaluate memory limits, mobile performance, format support and validation before promising it.

Automatic preparation is separate: PR #23, `fix/automatic-dish-model-preparation`, commit `af75b28`, merged as `8e8f011`. The model loads behind the photo when a dish opens; the camera still requires an explicit tap. 91 tests, type checks and build passed. A browser preview reached AR readiness without a preparation click.

## Controlled manual pilot workflow

Originals remain private and preserved. Existing manual upload/publish/approval behavior is unchanged. The smaller burger copy remains a candidate until appearance, dimensions and actual device placement pass.

`/pilot-model-preview` compares short-lived original/candidate Storage links supplied in the URL fragment. It cannot publish or approve a model. It rejects public or foreign asset URLs, has one explicit AR button, and expires after 15 minutes. All current pilot originals have no USDZ companion; iPhone Quick Look uses model-viewer's generated model and must be checked on an iPhone.

`pilot-model-staging` is an optional **temporary manual staging helper**, not an optimizer. Without configuration it returns 410. Operator configuration expires and pins the permitted model IDs, exact byte lengths, SHA-256 hashes and new private paths. It never overwrites originals, updates model approval, or activates a model. Keep gateway JWT verification enabled. Deploy a 410-only handler after staging is complete; any already issued asset links expire after 900 seconds.

Publish passing files through the signed-in owner's existing upload workflow. Capture original model IDs/paths first so the original can be republished through that same workflow if a regression appears. Do not delete old assets or replace files in place.

## Evidence and outstanding checks

The original burger is 27,855,172 bytes; candidate 8,500,524 bytes (69.5% smaller). Both passed the official glTF validator with zero errors and one shared generated-tangent warning. Scene bounds are recorded in `pilot-model-optimization.json`. Candidate shape bounds differ only slightly, but these checks do not establish appearance quality or real table scale.

Android preview timing and appearance/scale/exit-relaunch results were subsequently supplied by the user; see `pilot-android-timings.json` and the completion record below. Denied-camera recovery, mobile-data performance and iPhone Quick Look remain unverified. Desktop samples are not mobile benchmarks, and no universal loading target is claimed.

## Burger published after device acceptance

The user reported **pass** for optimized-burger appearance, table scale and exit/relaunch on Android. They later identified a Tecno Camon 30S in Pakistan and supplied Wi-Fi readings. Through the signed-in owner's existing “Upload & Replace 3D Model Now” action, the 8,500,524-byte copy was published as model `1bd8cf34-d909-4799-9636-3c839e9538b4`, version 4. The signed customer download's SHA-256 matches the validated candidate. Original version 3 and its Storage file remain preserved; no original asset was overwritten. Prices and gallery selection were not saved or changed by this model-only action.

The remaining copies passed official file validation with zero errors: double patty 4,255,252 bytes (74.9% smaller), Special Biryani 10,215,148 bytes (71.4% smaller), deal 1 8,532,856 bytes (62.2% smaller). The user subsequently reported all three pass appearance, table scale and exit/relaunch, authorizing their publication through the same owner workflow. Detailed originals/candidates and final publication state: `pilot-model-candidates.json`.

Manual offline preparation is reproducible with `scripts/optimize-pilot-copies.ps1`; it is not a hosted service or dependency required to keep the app working. No worker runs on the owner's computer. Source hashes are checked, original files are never overwritten, and candidates require separate validation/device acceptance.

Optional customer diagnostics (`?diagnostics=1` on a dish URL) show authorization, matching resource-download duration and post-download readiness. The latter includes decoding/rendering work rather than claiming a pure GPU measurement. Missing resource timing is reported as unavailable. The private comparison page also exposes preview-specific timings and prepares only its selected dish. No signed URL, password or service key is displayed in diagnostics.

## Reported Android Wi-Fi comparison

| Measurement | Original burger | Optimized burger |
|---|---:|---:|
| Preview-session authorization | 1,915 ms shared | 1,915 ms shared |
| Download | 24,089 ms | 3,158 ms |
| Post-download readiness | 686 ms | 232 ms |

The reported download was 86.9% shorter (about 7.63× faster). This is one user-reported Wi-Fi comparison, with uncontrolled cache/network conditions. The same authorization measurement is reused while switching versions; it is not evidence of two independent authorization runs. Post-download readiness includes decoding/rendering and is not a pure GPU benchmark. No mobile-data or all-device loading guarantee is inferred.

After preview acceptance, the temporary `pilot-model-staging` deployment was replaced by a JWT-gated HTTP 410 handler with no Storage/admin operations. Previously issued asset links retain their original 900-second expiry. The hosted optimizer remains deferred; no queue, migration or paid infrastructure was introduced.

## Completed pilot publication

All four user-accepted copies are now published through the existing signed-in owner workflow:

| Dish | Published version | Original bytes | Published bytes | Reduction |
|---|---:|---:|---:|---:|
| Double Patty Burger | 4 | 27,855,172 | 8,500,524 | 69.5% |
| double patty | 6 | 16,953,800 | 4,255,252 | 74.9% |
| Special Biryani | 3 | 35,704,516 | 10,215,148 | 71.4% |
| deal 1 | 3 | 22,544,256 | 8,532,856 | 62.2% |

No dish details, prices or galleries were saved during these model-only updates. All four original Storage files remain private and retained for rollback through the same owner workflow. Exact model IDs/paths, customer-byte hash verification and preservation checks are recorded in `pilot-publication-verification.json` and `pilot-model-candidates.json`. The hosted worker remains deferred. Camera-denial recovery, mobile-data timing and iPhone Quick Look remain unverified.
