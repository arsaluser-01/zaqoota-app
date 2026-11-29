# Next steps — Zaqoota Milestone 3

## Active

1. Finish cross-tenant read/write checks using two distinct authenticated staging restaurant principals; do not use elevated SQL to impersonate users.
2. In a separate waiter-only session, verify assigned request visibility, acceptance, escalation and completion attribution.
3. Continue staff-assisted order lifecycle testing from a waiter session, including assigned-table denial and actor attribution. Owner/manager confirmation and customer visibility are already verified.
4. Verify manager reassignment UI and request status refresh from a separate waiter/customer session; private Realtime remains unverified and polling fallback is in use.
5. Keep PR #58 draft and unmerged; do not deploy to production.

## Verified checkpoint

- Branch `codex/commercial-demo`, code commit `373215fe4f60c232ab07727db4e43f7bf86e6c77`, deployed to the isolated Cloudflare Pages preview at https://codex-commercial-demo.zaqoota-app.pages.dev.
- Staff-assisted Table 1 batches 5 and 6 were confirmed at Rs 330 and Rs 850. Customer menu showed batches 1–6, Rs 8,953 estimated total; POS remains final billing authority.
- Hosted manager-only workspace saved display name “Staging Manager”, received a synthetic Call waiter request, dispatched it to the Table 1-assigned waiter, and showed one open request after refresh.
- Migration `20261129232646_staff_dispatch_profiles` is applied to staging. Focused local checks: 8 tests across 3 files, TypeScript, Vite production build and build-safety passed. Existing large chunk warning remains.
- Synthetic `M3 Isolation Demo` has a staging-only active Table 1 and open dining session. URL query selection on the Arsal manager session continued to show Arsal Staging; this is not a two-principal backend isolation proof.
- Evidence: [hosted Milestone 3 manager and order verification](evidence/2026-11-30-m3-manager-dispatch.json).

## Parked / Later

- Two-principal authenticated cross-tenant checks await an M3 owner browser session. Waiter-only request escalation/acceptance and attribution are not hosted-verified.
- Physical phone, background/screen-off audio, WebSocket Realtime, POS billing integration, loyalty order earning and fairness scheduling remain incomplete or unverified.
- Preserve `dist-build-check/` and `mock-menu-upload.png`; keep PR #58 unmerged and production unchanged.
