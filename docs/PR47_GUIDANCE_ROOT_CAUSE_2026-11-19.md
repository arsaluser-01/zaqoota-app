# PR47: denied AR access — evidence and correction

## Verified facts and limits

Founder physically reports Tecno Camon 30S / Chrome157.0.8103.78: on staging9007826a, Never allow persists across reload; manually allowing permissions and reloading restores AR; no app guidance is visible. This is a failed guidance acceptance, not proof the application can force a new prompt. Earlier54097be/f100b2a9 and corrected56d74cb/9007826a failures remain preserved in [device evidence](ai/evidence/2026-11-19-pr47-retest.json).

**Confirmed local root cause:** the failure alert was inside the scrolling details panel, while the AR button is in a separate non-scrolling footer. At390×844 in the real DishDetails component, the alert existed at y679.5–869.5 but its scrolling parent ended at y732. Its recovery instructions were clipped. [Before screenshot](ai/evidence/2026-11-19-pr47-guidance-before.jpg). This proves a layout defect, not the complete phone-specific event sequence. No device trace establishes whether this phone additionally lost/swallowed its rejection. Do not label the device cause fully confirmed.

## Event sequence

Source: button checks readiness/capability, creates guarded attempt, starts15s watchdog and invokes activateAR synchronously in the user gesture. Installed model-viewer4.4.0 calls WebXR; its existing reviewed patch awaits cleanup and rethrows NotAllowedError/SecurityError before the global capability-block flag. DishDetails ignores pre-session not-presenting for a pending attempt, catches a current rejection, clears the lock/timer and stores failure. Browser resume preserves pending WebXR attempts and retained guidance. Generic errors and missing-response timeout have distinct diagnostic categories. Successful session-started clears feedback; another explicit tap creates a fresh attempt. Cleanup invalidates callbacks on unmount. No new model-viewer modification.

Actual local trace with the real DishDetails and simulated device boundary: attempt1 created at~122ms; activateAR invoked; not-presenting~127ms; NotAllowedError rejection~128ms; launch-failed~128ms; feedback rendered~133ms with guard inactive and alert visible. These are **simulated relative timings**, not Android latency. [Sanitized trace](ai/evidence/2026-11-19-pr47-guidance-local.json).

## Small correction

- Move the existing failure feedback into the AR footer, immediately above the sole table action. Accessible alert plus button description; no scroll required at tested viewport.
- Explain Chrome owns prompts and Never allow may require Site controls → Permissions → Camera / Augmented reality. Never promise another prompt.
- Keep explicit retry; add Reload this dish. It reloads the current URL, preserving restaurant/dish/table query context. App.tsx routes opened dishes to /m/:code/item/:id before displaying the modal. Reload is a fallback, not a permission bypass or automatic camera request.
- Preserve photos, inline3D, current launch locking, timeout, capability fallback, private delivery and normal exit/relaunch. No SQL, Edge, media, scale or owner/Admin behavior change.
- Add opt-in arDebug=1 console traces only in development or builds configured for exact isolated staging backendxhmjsqpegnmexqasjuvr. Production backend cannot enable it. Fixed event/category values, relative times, attempt/guard/session/visibility and DOM/viewport feedback checks only; no URLs, user/dish IDs, raw errors, credentials, camera data, persistence or remote reporting. Parent overflow clipping is included in visibility checks.

## Verification

232 automated tests across42 files, typecheck, six continuity tests and staging-configured production-mode build passed. Frozen Bun1.4.4 install passed with no dependency changes; the installed4.4.0 patch is unchanged and its five real ARMixin tests pass with mocked renderer/DOM boundaries. Existing model-viewer large-chunk warning remains.

Browser tests used the real DishDetails component, with fake device/model/backend boundaries. Tested denial, repeated permanent-denial equivalents with no prompt, grant, policy denial, generic errors, rapid double tap (one pending attempt), unmount/remount before delayed rejection (no stale failure), visibilitychange and persisted pageshow before/after rejection, restored grant without reload, normal simulated exit/relaunch, photos/inline, explicit reload retaining query, and15s no-response timeout. This does not verify physical placement or browser permission policy. Real owner/Admin/tenant hosted checks from9007826a remain historical; not rerun against unhosted new code.

During fixture editing, hot reload attempted to register the synthetic custom element twice. Subsequent test runs used full reloads; fixture registration now checks for an existing element. This was a development fixture error, not an application/camera failure. No physical result is inferred from fixture outcomes.

390×844 actual DishDetailsModal check: full feedback at y492.5–711 inside the footer and viewport; no scrolling. [Modal screenshot](ai/evidence/2026-11-19-pr47-guidance-modal.jpg). The preview still serves56d74cb: this new code is local/unmerged/undeployed pending separate staging authorization.

## Exact staging verification plan

After approval only: verify final PR head/CI and input hashes; build with existing isolated public config and staging canonical menu origin; deploy only existing ar-permission-recovery preview branch on zaqoota-staging-20261112. Record actual deployment ID and immutable real dish URL /m/stage-a/item/20000000-0000-4000-8000-000000000001?t=4. Do not invent an ID or call old9007826a the new build. Verify artifact hashes/deep routes, real synthetic menu/photos/inline/footer, authenticated owner/MFA Admin read-only where session available, and tenant/media protections. No backend/settings changes. Log out temporary CLI access. Keep production holds.

Founder clean test on that exact immutable origin: Site controls → Permissions → reset only that test site's Camera/AR choice; open dish, deny with Never allow, observe visible footer guidance without scrolling; tap again and confirm guidance returns; allow same-origin permissions; explicit AR retry; if browser still blocks use Reload this dish; confirm placement, exit/relaunch and photos/inline. Record each result separately. Synthetic cube does not accept food appearance or scale. If this attempt fails, stop speculative patches and obtain actual device trace.

## Minimal optional Android debugging

Founder controls phone consent: USB debugging on a trusted personal computer only, connect USB, open desktop Chrome chrome://inspect/#devices, discover USB devices, approve the phone's debugging prompt personally, inspect only the new staging dish. [Official Chrome instructions](https://developer.chrome.com/docs/devtools/remote-debugging). Add arDebug=1 to this staging dish query. In Console filter exactly Zaqoota AR trace, clear it, make one deny/retry/restore attempt, and copy **only those sanitized lines**. Do not export a HAR, whole console, Storage/Auth values, remote target list, device serial or screen/camera recording. Turn off USB debugging/revoke this computer authorization when finished. No account credentials or permissions are changed by the agent. This step is optional until needed; it has not been performed.

## Release gate

No merge or production deployment. Production remains0dc4e5f; both holds remain recorded unchanged, not freshly provider-reverified in this local-only session. Existing staging9007826a remains failed for guidance. Next approval is one replacement isolated staging preview of the new exact tested head, with real-menu/auth/security checks and physical retest. Production authorization comes only after acceptance. No model size/media/backend/billing/Auth/DNS/email/backup changes.

## Approved staging execution — 2026-11-18T19:51:14.618Z

November19: approved PR47 sourcec9c24c97ff0847b580fe6a451c567bc110da11f6 published; application/continuity CI passed. One isolated Previewb178c40b-35e2-44fb-9821-1e1d192faeea deployed on staging backendxhmjsqpegnmexqasjuvr.16 immutable+alias artifact hashes and4 routes each passed; real synthetic menu/photo/inline/desktop AR fallback, authenticated owner/MFA Admin and17 scoped tenant/media assertions passed. Local390×844 denial warning/reload tested; actual hosted Android denial/restoration/placement is awaiting founder, not claimed passed. Both production holds reloaded active; CF production66151621 unchanged; no production/backend/media/scale changes. Wrangler logout verified. Final planned iteration: if physical retest fails, record and STOP for founder prioritization; no automatic patch cycle.

[Full ledger](ai/evidence/2026-11-19-pr47-final-preview.json). Deployment source remainsc9c24c97ff0847b580fe6a451c567bc110da11f6 even if later evidence-only commits advance PR head. [Final physical dish](https://b178c40b.zaqoota-staging-20261112.pages.dev/m/stage-a/item/20000000-0000-4000-8000-000000000001?t=4). Reset only this new test origin's Camera/AR permission if a clean prompt is needed. No production proposal is actionable before physical acceptance and separate approval.

## Latest founder result — 2026-11-18T19:54:15.691Z

November19 founder final-preview feedback: guidance is visible and Reload this dish reloads the app. Another AR tap does not prompt; founder confirms the same site permission is still Blocked. Record guidance and reload as user-reported PASSED, while recovery after manually allowing permission on b178c40b remains unverified. Reload does not remove Chrome’s saved denial. No new application defect is established by absence of a prompt while Blocked. Placement/exit/relaunch/photos/inline not separately reported on this candidate. No source patch, redeployment, merge or production change; final-iteration stop-for-prioritization rule remains.

Browser policy reference: [Chrome permissions](https://support.google.com/chrome/answer/114662?co=GENIE.Platform%3DAndroid&hl=en). The next user step is to allow Camera/AR manually for this exact origin, then try AR and use the reload fallback if needed. No promise of an automatic prompt while Blocked.
