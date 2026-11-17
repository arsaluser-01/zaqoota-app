# PR46 staging preview — November18 handoff

## Exact deployed state

- Preview: https://pr46-performance.zaqoota-staging-20261112.pages.dev/m/stage-a
- Immutable final revision: https://4877ccf3.zaqoota-staging-20261112.pages.dev
- Cloudflare project `zaqoota-staging-20261112`, branch `pr46-performance`, environment **Preview**; deployment `4877ccf3-392c-47cc-b9e2-ba396232838a`.
- Reviewed source **`0dc4e5fb229caf4ecd5789dde9e62e4262801003`**, detached clean build; PR46 remains draft/unmerged. Subsequent handoff commits do not change this runtime reference.
- Backend only **`xhmjsqpegnmexqasjuvr`**. Existing traffic1/model5/gallery5 remain unchanged by this preview task.
- All **16 final static-file hashes** independently matched local manifest. Four HTML fallback routes passed: menu, dish, owner, Admin. Browser build-safety scan and uploaded-JavaScript scan found no production Supabase reference or privileged key.

Initial revision `9fb21152-017c-4d68-8721-e5765149c15b` used the same reviewed source, but owner share/QR links inherited the production frontend default. No production link was opened. Corrected only the existing supported `VITE_PUBLIC_MENU_ORIGIN` to the staging alias and updated the **same approved preview branch**, producing final4877. No application source, provider Auth settings, production config or automatic-build hold changed. The initial revision remains historical, not the acceptance URL.

Full sanitized measurements, source/artifact hashes, acceptance limits and rollback-function metadata: [evidence](../ai/evidence/2026-11-18-pr46-preview.json).

## Verified behavior and limits

| Area | Observed result |
|---|---|
| Customer flow | Initial same-source preview: menu/category, dish details, synthetic private gallery, automatic preparation and inline3D worked. AR tap on desktop displayed the expected unsupported-device message; photos and inline view remained usable. |
| Final artifact | All16 file hashes, staging-only configuration and4 SPA routes passed after the menu-origin correction. Final post-config customer browser revisit was blocked, not executed; do not present it as a pass. |
| Owner | Final revision: existing synthetic owner signed in; dashboard,7-day analytics, menu list and edit form opened. Editor cancelled without saving. QR and share destinations now point to staging.30-day filter was toggled, but completed30-day report was not captured. |
| Admin | Founder signed in privately and completed MFA. Final revision retained verified MFA after reload. Overview, restaurant list/details, subscription, charges/renewals, payment and privileged-history tabs navigated read-only. No agreement/payment/charge/operator action performed. |
| Isolation | Seven read-only API assertions passed: own dish visible; foreign dishes/members/models/photos hidden; ordinary owner is not operator and reporting RPC returns42501. Browser ordinary-owner Admin page also denied access. |
| Test correction | Initial membership HEAD query requested nonexistent `id`, giving null count. Corrected to actual `restaurant_id`; all four foreign table counts were zero. No RLS/grant changes; not a confirmed leak. |
| Images/models | Staging has no real meal poster fixture; photo fallback and tiny private gallery/model exercised. This does not validate optimized poster quality, real burger scale or production meal presentation. No media replacements/uploads. |
| Devices | Founder explicitly chose **device test later**. Android placement/exit/relaunch/permission recovery and iPhone remain unverified for PR46. Prior too-large AR scale issue is unchanged. |

The last browser operation failed automatic approval review due a **usage limit**, not a manual rejection or a finding that the page is unsafe. The attempted final dish revisit/owner return was not executed. No alternate browser, raw control method or request workaround was used. Continue that check only when access is restored, or obtain founder-performed evidence. Do not infer phone acceptance from desktop fallback.

## Equivalent frontend performance

Twelve Lighthouse12.8.2 runs: three desktop actual-network and three simulated-mobile per version, alternating order, fresh isolated profiles, same stage-a fixture and shared staging backend. Baseline was the previous `admin-sprint` frontend. User-reported network is Faisalabad StormFiber home Wi-Fi; mobile simulation150ms RTT/1.6Mbps/4xCPU is **not physical Pakistani cellular testing**. No heavy concurrency test repeated.

| Median, n=3 per cell | Earlier staging | PR46 initial preview |
|---|---:|---:|
| Desktop LCP | 2.31 s | 2.23 s |
| Desktop FCP | 1.15 s | 1.13 s |
| Desktop transfer | 649.5 KB | 296.7 KB |
| Simulated-mobile LCP | 5.76 s | 3.41 s |
| Simulated-mobile FCP | 3.96 s | 2.31 s |
| Simulated-mobile TBT | 332 ms | 102 ms |
| Simulated-mobile transfer | 649.3 KB | 296.3 KB |
| CLS | 0 | 0 |

Mobile lab LCP improved about41%; desktop difference is small. LCP ranges: baseline desktop2.07–4.02s / optimized2.15–2.23s; baseline mobile5.17–5.83s / optimized3.36–3.86s. Small samples do not justify p95/SLA or field Core Web Vitals claims; INP unmeasured. This one-dish synthetic menu is not the November16 four-dish production menu, so their LCP values are not directly comparable.

The timing suite used initial9fb; final4877 changes only the supported menu-origin build variable, with source identical. All final bytes/hashes were reverified, but the full timing suite was not rerun after that config-only correction. No final-revision timing is fabricated.

Captured network samples show initial JS transfers approximately505.7KB baseline versus90.8KB entry +62.2KB shared runtime for PR46. No model-viewer/owner chunk was fetched by the captured initial menu navigation. Google Fonts stylesheet failed in both versions; typography may use fallback fonts. Analytics endpoint failure is intentional Lighthouse blocking, avoiding analytics writes. No app asset/API HTTP failure appeared in those captured lab samples. Inspected customer/Admin console samples were empty of errors/warnings; there is no complete authenticated HAR.

Hashed assets still report `public,max-age=0,must-revalidate`; this task did not implement immutable caching or establish warm-cache benefit. CDN cache-status is recorded only where actually exposed. Residual media authorization latency from the earlier sprint remains; this preview does not establish1,000-user capacity.

## Safety and continuity

Production runtime remains93db1a9. Vercel exit0/“Don't build anything” and Cloudflare production automatic-disabled were reread before preview deployment; Cloudflare previewNone was verified in the preceding sprint and not changed here. A fresh complete final hold/dashboard recheck was not completed after browser access failed; historical evidence is not a fresh guarantee.

Production model3/gallery5 definitions were read-only preserved locally for future rollback planning; all normalized source files match frozen93db1a9. No production function was deployed. No SQL, Auth settings, DNS, billing, backup schedule, menu edits or production deployments occurred. Normal staging login/analytics/admission activity is expected; owner API tests used an in-memory separate session and local-scope sign-out.

Official Cloudflare OAuth used account/user read + Pages write + standard offline session renewal, protected by Windows keyring. **Logout succeeded; subsequent whoami returned unauthenticated.** Founder-managed browser staging login was preserved. No token/password/MFA/recovery material enters Git. Original media, backups, unrelated root edits and Corporate Lemon remain untouched.

Documentation review against mainca415ee: PR46 correctly brings forward completed-release evidence rather than main's stale preflight state. Clarified the historical release-approval paragraph, updated staging function versions and added this hosted-preview status. November14 approvals do not authorize a PR46 production rollout.

## Next gate

Finish the deferred Android checks and the blocked final-config customer browser recheck. Then freeze PR46's exact final head/CI and prepare production public-config artifacts for explicit review. [Coordinated production proposal](PR46_PRODUCTION_RELEASE_PROPOSAL.md) is conditional and **not execution approval or ready-to-release certification**.

![Final staging owner QR destination](evidence/pr46-staging-owner-qr.jpg)

## Final acceptance update
The earlier deferred/blocked entries above are historical. [Final acceptance evidence](../ai/evidence/2026-11-18-pr46-final-acceptance.json) supersedes them: founder Android menu/photos/inline/placement/repeated camera/exit-reopen pass, no camera errors; permission-denial recovery NOT TESTED; sizing deferred. The final browser recheck is now complete and both production holds were freshly verified. The production proposal is ready for one explicit technical-release approval; no production action executed.
