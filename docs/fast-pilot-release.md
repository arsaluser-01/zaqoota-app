# Fast pilot release — 8 November 2026

**9 November follow-up:** automatic dish preparation and all four phone-accepted optimized pilot copies are now live. Originals remain preserved; hosted automatic optimization was deferred by the owner. Current publication and Android Wi-Fi measurements: `pilot-model-publication.md`. Earlier dated candidate/unverified notes below describe the state before that follow-up.

## AR correction

`fix/ar-single-launch` starts from updated main (`0068251`). The small slotted AR button was removed; an empty hidden slot and `--ar-button-display: none` suppress the native launcher. Inline 3D remains separate; only the bottom action launches AR after preparation and a fresh tap.

The removed button called the app handler while model-viewer's shadow-root AR container also handled the same bubbling click. The app now takes a synchronous launch lock before activation, keeps it through a WebXR session, and invalidates stale promise rejections after exit/failure. Resume handling follows actual hidden/visible transitions or BFCache restoration, not incidental focus. A stable lifecycle effect preserves the launch watchdog across React renders.

Authorization and model readiness are measured separately with the Performance API (`zaqoota-model-authorization`, `zaqoota-model-ready`). Readiness includes transfer, decoding and rendering; model-viewer progress is not described as a network-only timer. No signed links are logged.

## Verification and release gates

- TypeScript, 80 tests across 14 files, and production build passed on the AR branch. Existing large-bundle warning remains.
- Physical Android Chrome table placement, exit/relaunch, permissions and slow mobile data still require the user's phone. Desktop rendering cannot certify AR placement.
- Existing model originals are preserved. Do not silently publish optimized derivatives without appearance, scale and device checks. Do not claim existing 14–34 MiB models satisfy mobile loading targets.
- Live restaurant prices and availability need owner confirmation; no test should change them speculatively.
- Actual password-reset inbox delivery remains a mailbox test; prior API recovery checks did not prove delivery.
- Use `https://zaqoota-app.vercel.app` until an owned domain is supplied. Never print QR codes tied to a preview deployment.
- Confirm a commercial Vercel plan before restaurant rollout. Hobby is non-commercial only: https://vercel.com/docs/limits/fair-use-guidelines. Do not change billing without authorization.

## Marketer handoff

Demonstrate scan → browse/search → dish photos → optional 3D/AR on a verified phone → local selection shown to staff. Explain that selections are not submitted orders. Verify a real owner's price/availability update and contact route before onboarding. Never promise untested devices or that AR improves sales.

Release only device-verified AR dishes for the live pilot. If the phone check fails, keep the photo menu usable and disable AR for affected dishes through the existing model-publication workflow before live restaurant handoff. Do not remove original assets.

## Implemented release and current handoff

- PR #19 merged as `af56c67`: single AR control and launch-state fixes. PR #20 merged as `e1a4466`: existing stable QR and saved-selection fixes. Production Vercel deployment succeeded for `e1a4466`.
- Production browser checks passed at `https://zaqoota-app.vercel.app/m/6182f307`: direct opening, refresh, dish opening, signed inline model rendering, switching to photos and back, and unsupported-desktop AR fallback. These do not establish physical Android placement. Screenshot: `ar-single-launch-production.jpg`.
- Current public menu exposes four dishes at Rs 450 / 200 / 550 / 2,500. These values were read, not changed or certified by the restaurant owner. Previous isolated owner CRUD tests passed; no new mutations of existing restaurant content were performed in this release.
- One existing burger GLB measured 27,855,172 bytes, 1,602 ms authorization and 6,289 ms transfer on this desktop connection. This is one sample, not an Android/mobile-data benchmark.
- Prepared a **local, unpublished** derivative: 8,500,524 bytes (69.5% smaller), 75,000 rather than 500,000 triangles, three 1024px PNG textures rather than 2048px. gltfpack 1.3.0 used no quantization/compression extensions, retained named nodes/materials/extras and default simplification error limit. Header/buffer/PNG checks and bounds comparison are recorded in `pilot-model-optimization.json`; visual quality and device compatibility remain unverified.
- Both original and candidate are retained in ignored `.model-artifacts/`. No model publication, approval or storage object was changed. Loading of the currently published model therefore has not been accelerated by this candidate yet.
- Vercel Domains UI shows only `zaqoota-app.vercel.app` with valid production configuration; the team is **Hobby**. Commercial rollout requires a suitable paid plan; no billing or domain purchases were authorized/performed.
- Remaining before actual restaurant handoff: user's Android placement/relaunch/denial test; candidate visual/scale approval before publication; real reset-email delivery; restaurant content confirmation; commercial hosting eligibility. No failing dish was identified through a physical test, so existing model availability has not been changed speculatively.

## Handoff follow-up

The user accepted the AR-button correction as resolved and requested the remaining pilot tasks. No further AR-button changes were made. The live app accepted a password-reset request to the mailbox the user supplied, and the user confirmed the requested inbox/reset-screen check. Password entry remained with the user; no password or recovery token was collected. This resolves the previously pending real email delivery/reset-screen check, but does not independently certify every Auth scenario.

All **21** fresh public API/media/production-route checks passed (`pilot-live-checks.json`). The official Khronos glTF validator found zero errors in both local burger models, with the same existing generated-tangent warning (`pilot-model-validator.json`). The smaller model remains unpublished pending visual/scale approval and phone testing.

The marketer's script, owner onboarding, launch gates and support steps are in `restaurant-pilot-handoff.md`. `pilot-menu-card.html` is printable and `pilot-menu-qr.svg` is the sample-menu QR. Each actual restaurant needs its own QR; the sample menu is not owner-certified restaurant content. Hosting is still Hobby and no custom domain was provided. No billing, original menu data, model approvals or published assets were changed.
