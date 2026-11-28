# Zaqoota project state

## Commercial demo · 28 November 2026

- Active branch: `codex/commercial-demo`; protected Cloudflare preview: https://codex-commercial-demo.zaqoota-app.pages.dev.
- Isolated worktree: `.model-artifacts/commercial-demo`. Preserve the separate main checkout and untracked `dist-build-check/`.
- Staging is the isolated `zaqoota-staging` Supabase project. No production database, production deployment, DNS, Hostinger, R2 or backup changes were made.
- Eight feature migrations pre-existed; two staging-only migrations add manager/waiter roles and table assignments, owner-only menu writes, role-scoped requests and a time-limited demo entitlement (40 dishes, 0 AR, 30 days; no payment claimed). Both were applied to staging.
- Arsal Staging is published with synthetic bilingual dishes, six active tables, a 15% Chicken Tikka offer, discounted Biryani + Mint Cooler bundle, recommendations, enabled feedback/loyalty/WhatsApp and manager/waiter memberships.
- Staging menu-import Edge Function is active with JWT verification and a staging-project-pinned mock provider; deterministic examples are labeled mocked and no paid provider key/call is used.
- Staff workspace has responsive branded request/table/loyalty views, manager table assignments, owner role-selecting invitations and owner controls. Waiter access is table-assignment scoped in database functions and RLS.
- Current source passed TypeScript, seven focused staff/import tests, production build, build-safety checks and `git diff --check` after the source edits.
- Hosted customer browser verified published table-1 menu, Urdu switch, offer/bundle price, service request submission/status, anonymous feedback confirmation, loyalty enrollment and WhatsApp bundle message preview without sending. Browser used preview deployed before the current source commit.
- Owner/staff authenticated workflows, mock import UI, manager assignments, request accept/complete, realtime delivery and physical-phone behavior remain unverified pending distinct owner/waiter sessions and current preview deployment. Staff polling fallback is used; do not claim live Realtime delivery.
- No persistent staff-assisted order backend exists; defer it. Product redesign beyond current staff workspace is unfinished.

## Release boundary

- Keep staging-only. Do not merge into main or deploy production. Cloudflare Pages preview is the only authorized application deployment target; leave Vercel production, Access protection and payment records unchanged.
