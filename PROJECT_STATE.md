# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-12-01T01:23:48+05:00
- Reviewed source baseline: a68c72a8cad731ca91c4da123fd2c373413ffd42
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · customer authentication acceptance

- Worktree `.model-artifacts/commercial-demo`; branch `codex/commercial-demo`; source fix committed as `b70706f`. PR #58 remains draft, open and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Confirmed staging Auth cause: Site URL is `https://admin-sprint.zaaqoota-staging-20261112.pages.dev`; its two allowed redirects were only that host’s `/owner` and `/reset-password`. Default Magic link template uses `{{ .ConfirmationURL }}`. The app generated the stable preview customer menu URL, which was not allowed; Auth fell back to Site URL.
- Staging Auth now allows `https://codex-commercial-demo.zaqoota-app.pages.dev/m/*`. The Site URL and existing owner/reset entries remain unchanged. Production Auth was not modified.
- Customer callback routing fix sends marked `/m/<restaurant>?customer_auth=1` callbacks only to customer storage; shared auth detection is limited to `/owner` and `/reset-password`. Unclassified and malformed customer callbacks are ignored. Customer redirect builder preserves restaurant and table on the stable preview origin.
- Focused Vitest: 2 files / 13 tests passed. TypeScript, production build, build-safety checks and `git diff --check` passed. Existing large model-viewer/PDF chunks emit the known size warning.
- One previous authorized customer link landed on the Site URL and did not produce a signed-in customer session. No second email has been sent. A new one-link acceptance attempt requires separate user approval.
- Customer auth, favorite sync, eligible order history/reorder, authenticated two-tenant isolation, direct waiter unassigned-table denial, browser notification receipt, exact viewport captures and physical-phone behavior remain open.
- Existing staging loyalty safeguard remains applied; actual duplicate/concurrent receipt transactions remain unverified without a qualifying POS-settled receipt.
- No production change, merge, payment, paid AI, WhatsApp send, backup/recovery, DNS, Hostinger or R2 operation occurred.

## Next

Push `b70706f`, verify its protected Pages preview and update PR #58. After user approval, send one new sign-in link to the previously supplied test inbox and verify callback URL, customer session storage, account state and sign-out isolation. Then continue the authenticated customer and security acceptance gates.
