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
- Staging Auth metadata showed the earlier successful login at 20:47:42 UTC, before the marker-tolerant callback deployed at 20:59 UTC. After one newly authorized link, Auth recorded another successful login at 21:27:49 UTC. The user reports the destination showed the site signed in. However, the available in-app `/account` tab still showed the sign-in form after reload, so live session storage in that exact browser context is unresolved.
- A synthetic integration test runs the real Supabase client on a markerless menu callback and verifies the session is stored/read under `zaqoota.customer.auth`, while shared staff auth stays signed out. Focused auth tests: 14 across 3 files; TypeScript passed. Browser evaluation does not expose localStorage, so no live storage contents were inspected. No further email is needed unless the customer account remains signed out in the same browser context that opened the link.
- Existing production build and safety checks passed for the callback source change; only the later test/documentation checkpoint is not a runtime code change. Existing large model-viewer/PDF chunks emit the known size warning.
- Customer auth, favorite sync, eligible order history/reorder, authenticated two-tenant isolation, direct waiter unassigned-table denial, browser notification receipt, exact viewport captures and physical-phone behavior remain open.
- Existing staging loyalty safeguard remains applied; actual duplicate/concurrent receipt transactions remain unverified without a qualifying POS-settled receipt.
- No production change, merge, payment, paid AI, WhatsApp send, backup/recovery, DNS, Hostinger or R2 operation occurred.

## Next

The post-fix link has been used and Auth confirms a successful login. If the user still sees the sign-in form, verify `/account?restaurant=fdf1f480&t=1` in the exact browser context that opened the link; do not send another email unless that session remains unavailable. Then verify favorites, history/reorder, privacy/sign-out and remaining authorization gates. Keep PR #58 open/unmerged and production unchanged.
