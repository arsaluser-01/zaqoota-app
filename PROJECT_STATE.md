# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-12-01T01:23:48+05:00
- Reviewed source baseline: a68c72a8cad731ca91c4da123fd2c373413ffd42
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · customer authentication acceptance

- Worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; callback fix `33cfb8d` deployed; latest branch checkpoint `35b70b6`. PR #58 remains draft, open and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Confirmed staging Auth cause: Site URL is `https://admin-sprint.zaaqoota-staging-20261112.pages.dev`; its two allowed redirects were only that host’s `/owner` and `/reset-password`. Default Magic link template uses `{{ .ConfirmationURL }}`. The app generated the stable preview customer menu URL, which was not allowed; Auth fell back to Site URL.
- Staging Auth now allows `https://codex-commercial-demo.zaqoota-app.pages.dev/m/*`. The Site URL and existing owner/reset entries remain unchanged. Production Auth was not modified.
- Customer callback routing handles Supabase auth response parameters only on `/m/<restaurant>`, even if the `customer_auth` marker is lost; those callbacks use isolated customer storage. Shared owner/staff callback handling is disabled on menu routes and remains limited to `/owner` and `/reset-password`. Customer redirect builder preserves restaurant/table context on the stable preview.
- Cloudflare Pages preview for the branch is active at https://codex-commercial-demo.zaqoota-app.pages.dev and uses only staging Supabase. Application callback fix `33cfb8d` is included.
- Staging Auth metadata shows the test account confirmed at 20:20:37 UTC and last signed in at 20:47:42 UTC; Auth logs show a login at 20:47:42. The customer callback fallback deployed at 20:59 UTC, so the last email link was successfully used before that fix. The user-reported menu URL had table context but no visible `customer_auth` marker; then-deployed code required that marker, while shared auth was disabled on menu routes. This explains the successful Supabase login but missing app session.
- A new synthetic integration test runs the real Supabase client on a markerless menu callback and verifies the session is stored/read under `zaqoota.customer.auth`, while the shared staff client remains signed out. Focused auth tests: 14 across 3 files; TypeScript passed. The account page still shows signed out for the pre-fix attempt. Browser evaluation does not expose localStorage, so no live storage contents were inspected. No further email was sent.
- Existing production build and safety checks passed for the callback source change; only the later test/documentation checkpoint is not a runtime code change. Existing large model-viewer/PDF chunks emit the known size warning.
- Customer auth, favorite sync, eligible order history/reorder, authenticated two-tenant isolation, direct waiter unassigned-table denial, browser notification receipt, exact viewport captures and physical-phone behavior remain open.
- Existing staging loyalty safeguard remains applied; actual duplicate/concurrent receipt transactions remain unverified without a qualifying POS-settled receipt.
- No production change, merge, payment, paid AI, WhatsApp send, backup/recovery, DNS, Hostinger or R2 operation occurred.

## Next

One fresh one-use staging link is needed to test the corrected build because Auth confirms the prior link was consumed before deployment. Ask approval first. The user should open the link in the same ChatGPT in-app browser, expect return to `/m/fdf1f480?t=1`, then open Customer account and see “Signed in as”. After that, verify customer-only session state, restaurant/table context, favorites, history/reorder, privacy/sign-out and remaining authorization gates. Keep PR #58 open/unmerged and production unchanged.
