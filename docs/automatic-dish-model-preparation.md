# Automatic opened-dish preparation — 9 November 2026

Opening a dish with 3D now starts authorization and eager model loading while the photo and details remain usable. The bottom action is disabled with “Preparing 3D…” until ready. Inline 3D is retained. Only a fresh explicit click invokes AR; neither preparation nor signed-link renewal opens the camera.

Only `DishDetails` requests the model. The existing restaurant/dish React key remounts it when the selected dish changes. Authorization requests are aborted on cleanup and generation checks ignore stale completions. Closing a dish does not authorize other menu models. Existing locking, retry and renewal are retained.

Validation: TypeScript, 91 tests across 17 files, production build passed. New coverage checks automatic preparation intent, photo/details availability, disabled initial AR state, photo-only dishes, and authorization cancellation forwarding. Physical Android placement/exit/relaunch, denied camera and iPhone Quick Look still require device testing. No measured Android loading target is claimed.
