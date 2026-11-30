# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-12-01T01:23:48+05:00
- Reviewed source baseline: a68c72a8cad731ca91c4da123fd2c373413ffd42
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · customer authentication acceptance

- Worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; callback fix `33cfb8d` pushed. PR #58 remains draft, open and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Confirmed staging Auth cause: Site URL is `https://admin-sprint.zaaqoota-staging-20261112.pages.dev`; its two allowed redirects were only that host’s `/owner` and `/reset-password`. Default Magic link template uses `{{ .ConfirmationURL }}`. The app generated the stable preview customer menu URL, which was not allowed; Auth fell back to Site URL.
- Staging Auth now allows `https://codex-commercial-demo.zaqoota-app.pages.dev/m/*`. The Site URL and existing owner/reset entries remain unchanged. Production Auth was not modified.
- Customer callback routing handles Supabase auth response parameters only on `/m/<restaurant>`, even if the `customer_auth` marker is lost; those callbacks use isolated customer storage. Shared owner/staff callback handling is disabled on menu routes and remains limited to `/owner` and `/reset-password`. Customer redirect builder preserves restaurant/table context on the stable preview.
- Cloudflare Pages preview for `33cfb8d` is active at https://a16815de.zaqoota-app.pages.dev; stable branch URL is https://codex-commercial-demo.zaqoota-app.pages.dev. Preview remains isolated to Supabase staging.
- Focused Vitest: 2 files / 13 tests passed. TypeScript, production build, build-safety checks and `git diff --check` passed. Existing large model-viewer/PDF chunks emit the known size warning.
- Staging redirect mismatch was corrected. The user confirms this is their normal test site and reports the new link reached its Table 1 menu. A separate in-app `/account` tab still shows the signed-out form; no session callback was observed there, so live customer authentication remains unverified. No further email was sent.
- Customer auth, favorite sync, eligible order history/reorder, authenticated two-tenant isolation, direct waiter unassigned-table denial, browser notification receipt, exact viewport captures and physical-phone behavior remain open.
- Existing staging loyalty safeguard remains applied; actual duplicate/concurrent receipt transactions remain unverified without a qualifying POS-settled receipt.
- No production change, merge, payment, paid AI, WhatsApp send, backup/recovery, DNS, Hostinger or R2 operation occurred.

## Next

If live customer session acceptance is still required, obtain explicit approval before sending another link; the current account tab remains signed out. Then verify customer-only session state, restaurant/table context, favorites, order history/reorder, privacy/sign-out, two-tenant RLS and waiter assignment denial. Preview commit `33cfb8d` is active; PR #58 was updated. Keep the PR open/unmerged and production unchanged.
