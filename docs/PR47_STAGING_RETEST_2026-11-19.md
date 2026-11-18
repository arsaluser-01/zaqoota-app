# PR47 corrected staging preview — November19

Source **56d74cbf8ff0f00c733a51e710e5c7e7bd604750**; deployment **9007826a-da8d-4914-a0d8-3159b1684159**, Cloudflare Preview project zaqoota-staging-20261112, backend xhmjsqpegnmexqasjuvr only. [Exact Android dish](https://9007826a.zaqoota-staging-20261112.pages.dev/m/stage-a/item/20000000-0000-4000-8000-000000000001?t=4); [stable staging menu](https://ar-permission-recovery.zaqoota-staging-20261112.pages.dev/m/stage-a). Close the old dish tab before opening the new-build URL.

| Check | Result |
|---|---|
| Source / CI / artifact |PASS exact approved head, application+continuity checks,16 artifact/5 input hashes |
| Deployed output |PASS16 byte hashes and4 deep routes each on immutable and stable alias; no production backend/privileged browser key/test fixture |
| Actual customer flow |PASS existing menu/dish, private gallery1px image, automatic private model preparation and inline cube; return to photos |
| AR on this desktop |Expected unsupported-device notice; no physical camera/placement claim |
| Authenticated owner/Admin |PASS retained owner and MFA operator sessions, restaurant navigation; staging QR origin |
| Tenant/media |PASS7 owner/Admin +10 session/private-media checks;11 scripted Edge calls,0 scripted GLB downloads |
| Android denial/retry/restoration/placement/exit |**PENDING founder results on corrected56d74cb** |
| Previous revision |54097be/f100b2a9 remains **FAILED**: guidance absent/repeat tap no-op; preserved immutable |
| Production / cleanup |Unchanged; both holds reloaded; temporary Wrangler logged out and verified |

Synthetic cube/1px gallery does not validate food appearance or deferred AR scale. iPhone remains unverified. No source correction was implemented in this deployment session. [Actual browser screenshot](ai/evidence/2026-11-19-pr47-retest-menu.jpg); [portable evidence](ai/evidence/2026-11-19-pr47-retest.json).

If Android recovery fails again, capture actual phone model, Android version, browser name/version, exact origin, which Camera/AR/Google/OS permission prompt was denied, visible messages/button state and timing, and a sanitized device-side trace where safely available. Do not infer the reason from the local fixture or introduce another speculative patch. No device security/developer setting change or credential collection is authorized by this report.

The [production proposal](PR47_PRODUCTION_RELEASE_PROPOSAL.md) is a conditional draft only: physical acceptance must pass before requesting production approval. No merge, SQL, Edge, Storage, Auth, billing, DNS, email or backup change was made.

## Device follow-up — unresolved, not accepted

Founder reports Techno Camon30s, Chrome157.0.8103.78 (not independently verified). After selecting what they describe as Never allow, repeated taps do not prompt, but reloading the same web app prompts again. This does not prove a permanent browser block or complete recovery; exact site/prompt/permission states and the failed XR request remain to be inspected. Retry-guidance visibility, permission restoration, placement and exit/relaunch are not separately confirmed for corrected56d74cb. No further source correction or deployment was made.

Google documents that blocked site permissions can be changed in Chrome site settings, and lists Augmented reality separately: [camera permissions](https://support.google.com/chrome/answer/2693767?co=GENIE.Platform%3DAndroid&hl=en), [site permissions](https://support.google.com/chrome/answer/114662?co=GENIE.Platform%3DAndroid&hl=en). Those general rules do not establish the cause of this device’s reload-dependent behavior. First collect exact dialog/buttons, Camera/AR Ask/Allow/Block states before reload, exact origin and visible app guidance; then obtain a sanitized device trace if needed. No production approval request while unresolved.

## Clarification superseding the prior reload interpretation

The founder clarified that **9007826a does not re-prompt after Never allow, even after reload**. Re-prompting applied to previous/other addresses. Reported choices: allow while using the site, allow this time, never allow. The earlier same-address reload claim must not drive another patch. Chrome’s site-specific saved choice is consistent with this observation; a web app cannot override it to demand a prompt every tap. [Official permission choices and settings](https://support.google.com/chrome/answer/114662?co=GENIE.Platform%3DAndroid&hl=en). App guidance visibility and successful AR after deliberately restoring permissions on the same origin still need confirmation. Full acceptance remains pending; no source change or deployment followed this clarification.

## Latest physical outcome 2026-11-18T19:25:06.815Z

November19 founder confirms latest staging shows no retry/settings guidance after denial (FAILED). Manually restoring site permissions and reloading makes AR work (PASSED, founder-reported); recovery without reload is unverified. Persistent Never allow is browser policy, not the guidance defect. Source inspection places the alert inside scrolling details while the AR action is in a separate fixed footer: off-screen feedback is a hypothesis, not a verified cause. No code, deployment, browser-permission or production changes. PR47 remains unmerged and release-gated.
