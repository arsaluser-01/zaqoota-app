# Android AR permission recovery — November 18

## Actual physical production result

Founder reports **FAILED**: deny camera permission, tap the table action again, no new prompt/recovery; application reload required. Production menu/photos, inline 3D, placement and normal exit/relaunch **PASSED**. Latest report does not specify the exact production host, Android/browser version or current phone model; do not infer them from earlier tests. Previous “NOT TESTED” records remain historical and are superseded by [this acceptance evidence](ai/evidence/2026-11-18-ar-permission-recovery.json).

The scale correction remains separate. This task does not change model files, dimensions or AR scale.

## Confirmed source cause and bounded correction

Installed `@google/model-viewer` **4.4.0**, `lib/features/ar.js`, catches a WebXR presentation failure, cleans up, then sets module-global `isWebXRBlocked = true`. It also swallows the rejection and selects another AR mode. Zaqoota’s supported-WebXR modes are `webxr quick-look`; Android has no Quick Look, so later calls cannot enter WebXR. The flag outlives the viewer instance: remounting a dish alone would not fix it. This code path directly matches the founder’s reload-dependent symptom; device console tracing has not independently confirmed the exact exception name.

The six-line, Bun-managed dependency patch propagates **NotAllowedError/SecurityError** after the existing cleanup, before marking WebXR permanently blocked. It does not automatically retry or choose a different camera path after denial. Other capability failures retain the library’s existing fallback. Version is pinned to4.4.0; no dependency upgrade. The application preserves the pending attempt during pre-session `not-presenting` cleanup so the rejection reaches its existing failure handler. Permission-specific alert text explains explicit retry, Chrome site permissions, phone-level permissions and the possible need to reload after settings change. Other errors retain the generic retry message.

The application cannot override browser/OS permission policy or promise another consent prompt. `SecurityError` can represent policy restrictions as well as permissions; wording says access was not allowed rather than asserting a specific setting. No extra `getUserMedia` request, automatic camera opening, permission reset, private model-viewer API access or unsupported flag mutation is introduced.

Sources: [installed-version AR implementation upstream](https://github.com/google/model-viewer/blob/v4.4.0/packages/model-viewer/src/features/ar.ts), [WebXR permission specification](https://www.w3.org/TR/webxr/), [Bun dependency patches](https://bun.sh/docs/pm/cli/patch).

## Verification

| Check | Result and scope |
|---|---|
| Installed patched ARMixin |5 tests PASS: NotAllowedError, SecurityError, repeated denial then grant, normal exit/relaunch, unchanged genuine-capability fallback |
| Guidance classification |2 tests PASS; unrelated/network errors are not labelled permission denial |
| Existing lock/preparation checks |6 tests PASS; one bottom action, automatic opened-dish preparation, photos/details and stale-attempt guard retained |
| Full regression suite |41 files /229 tests PASS |
| Type check and production build |PASS, Node26.13.1 / Bun1.4.4; existing lazy 3D chunk-size warning remains |
| Frozen dependency reinstall |PASS; package/lock unchanged by reinstall, patch retained |
| Isolated browser fixture |PASS: denied twice → granted third attempt without reload; duplicate tap during session blocked; exit/relaunch succeeds; policy denial guidance; photos usable; another dish launches successfully |
| Mobile-width fixture |390×844 simulated browser viewport, readable settings guidance observed; [screenshot](ai/evidence/2026-11-18-ar-permission-mobile.jpg) |
| Staging-configured artifact |Built, not deployed; isolated backend only; no production reference or fixture code. [Manifest](ai/evidence/2026-11-18-ar-permission-preview-artifact.json) |
| Hosted staging / real Android retest |**PENDING deployment approval**, not passed |
| Production |Unchanged by this task; permission recovery remains FAILED until a new approved release and physical confirmation |

Browser fixture runs the actual DishDetails component with simulated viewer/device boundaries and no backend/camera access. The5 library tests execute the real installed patched ARMixin with mocked DOM/renderer boundaries. Neither is physical permission or placement proof. No hosted backend security test was needed for this frontend-only change; existing auth, private signing, tenant isolation and rate limits remain unchanged.

Reproduce: `bun install --frozen-lockfile`, `bun run test`, `bun run lint`, `bun run build`. Browser fixture: `bun x vite --config tests/browser/ar-permission.vite.ts`; open `http://127.0.0.1:3012/tests/browser/ar-permission.html`. This loopback URL is not a remote Android retest URL. Fixture controls never enter the normal production build. Local fixture server was stopped after verification.

## Exact next approval

Approve **one isolated Cloudflare staging frontend preview only**, from this fix branch’s exact reviewed head/artifact, in Pages `zaqoota-staging-20261112`, preview branch `ar-permission-recovery`, using only Supabase staging `xhmjsqpegnmexqasjuvr`. Proposed alias (not live yet): `https://ar-permission-recovery.zaqoota-staging-20261112.pages.dev/m/stage-a`. Allow official temporary Wrangler login if required and bounded synthetic menu/dish checks (at most10 visits/30 Edge calls/2 model downloads), then logout. No production action, merge, SQL, Edge deployment, Auth/settings or scale/media changes. Both production build holds must stay active.

Once staged, founder retests on Android: deny → tap again; if browser blocks re-prompt, follow settings guidance → return/retry; grant → place; exit/relaunch; photos/inline remain usable. Record prompt behavior separately from app recovery. iPhone remains unverified. Only after staging/physical acceptance prepare a separate production merge/release approval.

Branch starts from fetched main29e4c76. The prior release-only handoffccaca6f was carried as211b86f so this branch includes current serving identities rather than stale main prose. That documentation carry-forward adds no runtime feature. Root unrelated work and other worktrees are preserved.

Review: [draft PR47](https://github.com/arsaluser-01/zaqoota-app/pull/47), implementationf55576a. Read the current full PR head and CI before approving staging deployment. No merge or hosted preview has occurred.

## Approved hosted preview outcome — supersedes earlier pending status

Exact54097be deployed only to isolated staging f100b2a9. Real customer/menu/gallery/inline, authenticated owner/MFA Admin, QR origins and scoped tenant/media checks passed. Founder Android reports **FAILED**: guidance absent, another tap does nothing. Current preview is not acceptable for production. [Latest staging report](PR47_STAGING_ACCEPTANCE_2026-11-18.md).

A second app lifecycle defect is locally reproduced: permission UI hidden/visible return clears the launch generation and resets failure visibility. The additional local correction preserves pending WebXR requests across that return and retains existing guidance; normal native external AR reset stays intact.229 tests/typecheck/build and both event-order browser simulations pass locally. It has **not been deployed**. New exact-source preview approval is needed; no production release request is made.
