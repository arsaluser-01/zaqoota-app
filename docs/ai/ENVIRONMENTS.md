# Current verified environments — PR47 release

As verified during the November19 release: main5b2e9a371d6db5e09e5ae702de31c03e7c6193d9; runtimec9c24c97ff0847b580fe6a451c567bc110da11f6. Cloudflareb6df2bfc-c02f-482d-9da8-37eadc8d7dc8; Verceldpl_CZttcaNLTXByrDaVgDjKrtFujgNR. Production Supabaseabgyyzuhsupcsvroxpfs retains27 migration records and model4/gallery6/traffic1. Staging remains isolatedxhmjsqpegnmexqasjuvr, final previewb178c40b. Both build holds active; both temporary CLI sessions logged out. [Actual ledger](evidence/2026-11-19-pr47-production-release.json). Historical IDs below are rollback/history only.

## Earlier environment history

# Current verified environments — PR46 release

Verified 2026-11-17T23:52:08.868Z. This block supersedes historical identities below.

| Environment | Actual state |
|---|---|
| Main source | 29e4c76a3f17ffded62ee96beb3785d7cd452fd6; both CI checks passed |
| Reviewed production runtime | 0dc4e5fb229caf4ecd5789dde9e62e4262801003 |
| Cloudflare production | 66151621-5838-4ff7-a9e7-6577c490fb17; production branch remains production; automatic disabled, previews None |
| Vercel production | dpl_77FitWWyTKtKFW8NK1JhC7MRDfDn; Don’t build anything / exit0 |
| Production Supabase | abgyyzuhsupcsvroxpfs;27 migrations unchanged; traffic1/model4/gallery6 |
| Staging | unchanged by production rollout; isolated xhmjsqpegnmexqasjuvr |
| Temporary deployment CLI sessions | Both logged out, verified |

[Actual execution evidence](evidence/2026-11-18-pr46-production-release.json). No production operator, agreement, billing, Auth, DNS, backup or media publication changes.

## Historical environment records


Timestamped facts: [state.json](state.json), [baseline](evidence/2026-11-14-baseline.json). Refresh before mutation; a report is not a live guarantee.

| Environment | Identity and state |
|---|---|
| Integrated main | ca415ee4ae656cb0ad5e131d3de39ea56920102d; PR44 merged, both main CI checks passed; continuity source active; frozen runtime93 now deployed |
| Frozen application candidate | 93db1a96f19299166d65208a110f16e446d99558; runtime trees/configuration unchanged by continuity merge |
| Production Supabase | abgyyzuhsupcsvroxpfs; 27 hosted migrations (22 preserved +5 release), traffic v1/model v3/gallery v5; private models/item-photos |
| Staging Supabase | xhmjsqpegnmexqasjuvr; independent history, five candidates; traffic v1, model/gallery v5 (November17 optimization); synthetic restaurant data |
| Vercel production | arsaluser01-6925/zaqoota-app; dpl_5qEvRhhfctGx69sJjG7GXAtq4KAh; source93db1a96f19299166d65208a110f16e446d99558; Don't build anything |
| Cloudflare production | accountd9f7cd9840534316e5c087f82e685ff3 Pageszaqoota-app; 287e6eaa-38d5-4656-8f94-5bd77e11ff2d; source93db1a96f19299166d65208a110f16e446d99558; production branch production automaticDisabled, previewsNone |
| Admin staging | admin-sprint.zaqoota-staging-20261112.pages.dev; isolated backend; founder may need to sign in/MFA privately |
| Old prelaunch | zaqoota-prelaunch-20261112.pages.dev; user-reported Android success applies to that older URL only |
| Recovery | Fresh local loopback-only Supabase, no production connection/provider activation; same-host rehearsal, not replacement-machine proof |

Both production menus use /m/6182f307. Verify serving ID, commit and rendered behavior; HTTP200 alone is not version proof. Read fully loaded provider controls, not loading placeholders.

Frontend: public VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY plus supported VITE_PUBLIC_MENU_ORIGIN for share/QR destinations. Production points to production; previews only staging. Server-only Edge: managed service access, ZAQOOTA_TRAFFIC_SECRET and verified ZAQOOTA_TRUSTED_IP_HEADER; never in VITE output.

Vercel target Node26.x; Cloudflare Node22.23.4/Bun1.4.4. A Node24 pass alone is not provider verification. Record exact source/artifact/function/SQL versions after future approved promotion.

Auth Site URL remains Vercel. Both stable /reset-password callbacks were read-only verified; Cloudflare /owner confirmation callback is not listed. New-owner confirmation remains gated. No Auth setting change is authorized by this documentation.

Latest identity/hold/catalog observations: [PR44 merge evidence](evidence/2026-11-14-pr44-merge.json). Staging catalogs/functions freshly read; earlier full workflow/device tests are not rerun by this source-only verification.

November14 coordinated release supersedes old production IDs: [actual ledger](evidence/2026-11-14-production-release.json). Holds reloaded and verified; production Git ref staysb8268883. Both temporary CLI sessions logged out. No operator exists. Auth/callback settings unchanged.

PR46 isolated preview (November18 handoff): https://pr46-performance.zaqoota-staging-20261112.pages.dev ; deployment4877ccf3-392c-47cc-b9e2-ba396232838a, reviewed source0dc4e5fb229caf4ecd5789dde9e62e4262801003, backendxhmjsqpegnmexqasjuvr, explicit staging menu origin. Same-source initial9fb21152 is superseded. Founder MFA/operator and synthetic-owner checks observed on final preview; no production operator created. Temporary preview Wrangler login logged out and verified. [Evidence](evidence/2026-11-18-pr46-preview.json).
