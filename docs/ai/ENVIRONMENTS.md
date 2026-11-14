# Environments

Timestamped facts: [state.json](state.json), [baseline](evidence/2026-11-14-baseline.json). Refresh before mutation; a report is not a live guarantee.

| Environment | Identity and state |
|---|---|
| Integrated main | ca415ee4ae656cb0ad5e131d3de39ea56920102d; PR44 merged, both main CI checks passed; continuity source active, runtime rollout pending |
| Frozen application candidate | 93db1a96f19299166d65208a110f16e446d99558; runtime trees/configuration unchanged by continuity merge |
| Production Supabase | abgyyzuhsupcsvroxpfs; 22 historical migrations, gallery v3/model v1, no public-traffic; private models/item-photos |
| Staging Supabase | xhmjsqpegnmexqasjuvr; independent history, five candidates; traffic v1, model/gallery v3; synthetic restaurant data |
| Vercel production | arsaluser01-6925/zaqoota-app; HRx1JrYjvBkTqZukc11ukCZGUAc5; source35f561354ed943842ec5d4c6c9f2aedf48c7f958; Don't build anything |
| Cloudflare production | accountd9f7cd9840534316e5c087f82e685ff3 Pageszaqoota-app; 952359ba-f518-49a9-b658-afaa2bde01dc; sourceb8268883d195c3739d87332516e698fc6af3055c; production branch production automaticDisabled, previewsNone |
| Admin staging | admin-sprint.zaqoota-staging-20261112.pages.dev; isolated backend; founder may need to sign in/MFA privately |
| Old prelaunch | zaqoota-prelaunch-20261112.pages.dev; user-reported Android success applies to that older URL only |
| Recovery | Fresh local loopback-only Supabase, no production connection/provider activation; same-host rehearsal, not replacement-machine proof |

Both production menus use /m/6182f307. Verify serving ID, commit and rendered behavior; HTTP200 alone is not version proof. Read fully loaded provider controls, not loading placeholders.

Frontend: only public VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY. Production points to production; previews only staging. Server-only Edge: managed service access, ZAQOOTA_TRAFFIC_SECRET and verified ZAQOOTA_TRUSTED_IP_HEADER; never in VITE output.

Vercel target Node26.x; Cloudflare Node22.23.4/Bun1.4.4. A Node24 pass alone is not provider verification. Record exact source/artifact/function/SQL versions after future approved promotion.

Auth Site URL remains Vercel. Both stable /reset-password callbacks were read-only verified; Cloudflare /owner confirmation callback is not listed. New-owner confirmation remains gated. No Auth setting change is authorized by this documentation.

Latest identity/hold/catalog observations: [PR44 merge evidence](evidence/2026-11-14-pr44-merge.json). Staging catalogs/functions freshly read; earlier full workflow/device tests are not rerun by this source-only verification.
