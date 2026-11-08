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

Actual Android authorization, transfer and viewer-readiness timings have not been measured. Desktop samples are not mobile benchmarks. Preview AR placement, exit/relaunch, denied permissions and iPhone Quick Look must be reported separately. No performance target is claimed without device evidence.

## Burger published after device acceptance

The user reported **pass** for optimized-burger appearance, table scale and exit/relaunch on Android. Phone model and numeric timing were not supplied. Through the signed-in owner's existing “Upload & Replace 3D Model Now” action, the 8,500,524-byte copy was published as model `1bd8cf34-d909-4799-9636-3c839e9538b4`, version 4. The signed customer download's SHA-256 matches the validated candidate. Original version 3 and its Storage file remain preserved; no original asset was overwritten. Other dishes, prices and gallery selection were not saved or changed by this model-only action.

The remaining copies passed official file validation with zero errors: double patty 4,255,252 bytes (74.9% smaller), Special Biryani 10,215,148 bytes (71.4% smaller), deal 1 8,532,856 bytes (62.2% smaller). They remain unpublished until their private previews pass. Detailed originals/candidates and publication state: `pilot-model-candidates.json`.

Manual offline preparation is reproducible with `scripts/optimize-pilot-copies.ps1`; it is not a hosted service or dependency required to keep the app working. No worker runs on the owner's computer. Source hashes are checked, original files are never overwritten, and candidates require separate validation/device acceptance.

Optional customer diagnostics (`?diagnostics=1` on a dish URL) show authorization, matching resource-download duration and post-download readiness. The latter includes decoding/rendering work rather than claiming a pure GPU measurement. Missing resource timing is reported as unavailable. The private comparison page also exposes preview-specific timings and prepares only its selected dish. No signed URL, password or service key is displayed in diagnostics.
