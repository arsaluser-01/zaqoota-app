# Zaqoota project state

<!-- state-summary:start -->
- Verified state date: 2026-11-30T04:48:41+05:00
- Reviewed source baseline: 373215fe4f60c232ab07727db4e43f7bf86e6c77
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->

## Active work · Milestone 3 staff operations and ordering verification

- Worktree `.model-artifacts/commercial-demo`, branch `codex/commercial-demo`, source commit `373215fe4f60c232ab07727db4e43f7bf86e6c77`; draft PR #58 remains open and unmerged. Preserve untracked `dist-build-check/` and `mock-menu-upload.png`.
- Staging migrations `20261130100000_staff_assisted_ordering` and `20261129232646_staff_dispatch_profiles` are applied. The latter adds scoped staff display names, request escalation and manager dispatch/reassignment with assignment checks. Staff RPCs are authenticated-only; no public table grants were added.
- Hosted Table 1 ordering: manager confirmed staff-assisted batches 5 and 6 (mineral water 1.5 L + ice, Rs 330; half Chicken Karahi, Rs 850). Customer view showed all six confirmed batches and Rs 8,953 estimated running total. POS remains final billing authority.
- Hosted manager operations: saved profile name “Staging Manager”; received a synthetic Call waiter request and dispatched it to the Table 1-assigned waiter. Workload showed one open request after page refresh. Customer request remains “Waiting for staff” until waiter acceptance.
- Cloudflare Pages preview deployment `bd517f16-4d15-4280-b85b-ea698c20f8eb` serves commit `373215f` at https://codex-commercial-demo.zaqoota-app.pages.dev and targets isolated Supabase staging. Production remains unchanged. Focused tests (8 across 3 files), TypeScript and Vite build passed; existing large-bundle warning remains.
- The synthetic M3 restaurant has an active Table 1/open dining session. The Arsal manager URL query specifying M3 still showed Arsal Staging (UI-level signal only). Two-principal authenticated cross-tenant checks remain pending until a distinct M3 owner session is available. Waiter acceptance/escalation, distinct waiter attribution, physical-phone/background notification and WebSocket Realtime behavior remain unverified.
- No production change, merge, payment, paid AI, WhatsApp send, backup or recovery action occurred. Evidence: [hosted M3 manager and order verification](docs/ai/evidence/2026-11-30-m3-manager-dispatch.json).

## Next
Complete the separate M3 owner authenticated session for two-principal tenant checks; use a waiter-only session to verify dispatched request acceptance/escalation and staff attribution. Keep PR #58 unmerged and the production environment unchanged.
