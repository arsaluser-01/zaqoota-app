# Fast pilot release — 8 November 2026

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
