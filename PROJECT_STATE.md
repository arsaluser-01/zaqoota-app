# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-11-30T14:19:21+05:00
- Reviewed source baseline: f41a908eb50fe96c8d6e3f207035ace636775786
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · Milestone 3 staff operations

- Worktree `.model-artifacts/commercial-demo`, branch `codex/commercial-demo`, source commit `f41a908eb50fe96c8d6e3f207035ace636775786`; PR #58 remains draft and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Protected Cloudflare Pages preview serves this commit at https://codex-commercial-demo.zaqoota-app.pages.dev (deployment `23bb9432-588b-42d3-9f45-7dae1d37ab2e`). Cloudflare project `zaqoota-app` has production branch `production`, production deployments disabled, and preview include limited to `codex/commercial-demo`; preview Supabase hostname is `xhmjsqpegnmexqasjuvr.supabase.co`.
- Staging migrations `20261129232646_staff_dispatch_profiles`, `20261130082254_staff_visual_catalog`, and `20261130082307_staff_shift_assignments` are applied. No migration was needed for this code increment.
- Staff UI adds an opt-in browser alert for new service requests/escalations, polling every 15 seconds while active and every 60 seconds in a background tab, and a fixed five-destination mobile waiter bar. Role-gated manager/team and owner/settings navigation remains unchanged.
- Floor overview now summarizes active sessions, QR-ready tables, open requests and manager unassigned tables from authorized live data. Staff ordering uses a two-column tablet layout, denser photo catalog and a persistent mobile draft estimate/submit strip; server repricing remains authoritative.
- Hosted authenticated manager workspace survived refresh and displayed the deployed alert option, polling cadence, active Table 1 session and QR-enabled/no-session states for other tables. Manager order workflow and dispatch were verified in the prior checkpoint; no waiter-only session was available to test the new bar or notifications in the hosted UI.
- Focused checks for this increment: 7 tests across 4 files, TypeScript, production build and output bundle-safety passed. Existing large `model-viewer` chunk warning remains. Preflight was corrected for Windows PowerShell 5.1 and passed.
- DineBills public materials informed the separate role-focused navigation and touch-sized table/order actions; no competitor assets or branding were copied. Research did not find comparable restaurant waiter UI for the specified CentOps Consulting/WebSoln Labs names.
- Two-principal cross-tenant checks, waiter acceptance/escalation and attribution, exact 390×844/768×1024/1440×900 screenshots, physical-phone/browser notification delivery and screen-off behavior remain unverified. The current in-app browser showed the manager workspace only at its available viewport. No production change, merge, payment, paid AI, WhatsApp send, backup or recovery action occurred.

## Next

Obtain a distinct authenticated M3 owner session and waiter-only session for tenant/role tests and hosted waiter UX verification. Inspect all requested viewport sizes and continue remaining Milestone 3 requirements. Keep PR #58 unmerged.
