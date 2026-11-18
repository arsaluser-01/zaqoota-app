# model-viewer 4.4.0 permission retry patch

Install with the repository's pinned Bun1.4.4 and `bun install --frozen-lockfile`. `package.json` and `bun.lock` declare the exact patch; do not silently switch installers or remove it.

The patch changes only `lib/features/ar.js`, used by Vite's `module` resolution (confirmed in the built model-viewer chunk). It propagates permission/policy exceptions after normal cleanup, before the module-global WebXR capability block and automatic fallback. Generic capability failures keep upstream behavior. The default standalone prebundled `dist/` distribution is not patched and must not replace this application's module import.

Tests execute the installed ARMixin with simulated device boundaries. Before upgrading/removing the patch, rerun those tests and physical denied → settings/grant → retry, normal exit/relaunch and Quick Look checks. Do not patch private runtime symbols or force permission prompts. See [investigation and acceptance](../docs/AR_PERMISSION_RECOVERY_2026-11-18.md).
