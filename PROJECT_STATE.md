# Zaqoota project state

## Active work — commercial demo and PR #58
- Remote source of truth: branch codex/commercial-demo, head 2c8b002843d064583d4fbb101fca0d3ad8363c64; latest application source commit 275179937194fee3aa2c95060c66dac32a246c2e. PR #58 is open, draft and unmerged.
- Protected staging preview: https://codex-commercial-demo.zaqoota-app.pages.dev. Staging Supabase project: xhmjsqpegnmexqasjuvr. No schema, hosting or Access configuration changed. One synthetic staging service request was created and completed.
- Local .model-artifacts/commercial-demo remains at stale commit 4690e44 with existing modifications and untracked files; it was left untouched. Use the remote branch as source before future source edits.

## Verified acceptance — 1 Dec 2026
- Fixed staging diagnostic used the existing authenticated Arsal Staging waiter and ordinary app client: own service queue read PASS; M3 cross-tenant queue read returned explicit 42501; assigned Table 1 catalog access PASS; unassigned Table 3 absent from allowed table list; Table 3 order RPC returned explicit 42501 before order validation/write. No service-role impersonation or test order write.
- One synthetic Table 1 Call waiter request was submitted, received by the foreground waiter queue, accepted and completed. The customer menu showed Waiting for staff → Completed. The pending customer button was disabled. No OS notification or sound receipt was observed; the UI advertises 15s active/60s background polling and warns suspended/locked delivery is not guaranteed.
- The old Edge tab retained the temporary QA page in memory. A fresh protected-preview tab opened the same path and rendered the normal public landing page; the temporary tab was closed and Edge returned to /staff. Current source has no diagnostic route.
- Customer menu displayed Demo Rewards (0 stamps, 5 required, no activity; reward code unavailable). No paid or settled purchase was invented.
- Previously accepted owner navigation/analytics, central order pricing and customer sign-in-display results remain as recorded in the tracker/PR; they were not repeated.

## Code review and open acceptance
- Customer-account source/migration reviewed: favorites are RLS-scoped to the authenticated user and restaurant; history filters by user and restaurant; reorder rebuilds from current menu/offer data and normal server repricing. Current in-app customer context was signed out, so favorites persistence/sync, private history, reorder, customer isolation and customer-only sign-out remain untested live.
- Loyalty duplicate-code safeguard migration and prior SQL-contract results remain. Live award, duplicate receipt, redemption and reward-history acceptance require a legitimate qualifying settled purchase; none was fabricated.
- Manager escalation/dispatch was previously hosted-verified. Automatic workload balancing/fairness is not implemented.
- Admin portal source review confirms operator MFA gating, restaurant search/status filters, versioned package/capacity assignment, expiry/renewal state, charge/receipt history, payment verification, suspension/restoration and audit actions. No operator/MFA session was available for live acceptance; no payment or package change was made. Separate entitlements for each of the eight feature areas were not verified.
- Commercial limitations: genuine restaurant photography is needed; physical-device acceptance is open. Prior production builds warned about the large model-viewer chunk; this pass made no bundle, Lighthouse, Supabase egress or request-volume measurement.
- Mausbot/Lens proposal: keep the current Access-protected preview and synthetic staging data; give each reviewer a named, preview-only Access identity and separate app role/session. A public demo needs a distinct isolated database/access policy; confirm recurring database or bandwidth cost before creation.

## Guardrails
No production deployment, staging schema change, hosting or Access policy change, merge, payment, paid AI, real WhatsApp send, backup, Hostinger, DNS or R2 operation occurred. One synthetic staging service request was created and completed. The documentation-only branch update was not manually deployed; automatic preview build status was not checked.