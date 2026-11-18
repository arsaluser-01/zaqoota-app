# PR46 production release — verified result

Verified 2026-11-17T23:52:08.868Z; client date November18, Asia/Karachi.

| Item | Result |
|---|---|
| Approved PR head | 2bf67d91bb5428c9973291265a4c76d8ffa2ffde |
| Normal main merge | 29e4c76a3f17ffded62ee96beb3785d7cd452fd6 |
| Reviewed/runtime source | 0dc4e5fb229caf4ecd5789dde9e62e4262801003 |
| Main CI | Application44195081738 and continuity44195081676: success |
| Cloudflare deployment | 66151621-5838-4ff7-a9e7-6577c490fb17 |
| Vercel deployment | dpl_77FitWWyTKtKFW8NK1JhC7MRDfDn |
| Functions | model4 / gallery6; traffic1 unchanged |
| SQL/Storage changes | None;27 migrations,3 restaurants,8 dishes,16 models,52 objects unchanged |
| Artifacts | Both hosts16 files verified; production backend/no privileged browser credentials; four SPA routes each |
| Customer | Real branding/prices/photos; automatic preparation, inline3D and ready AR controls passed on both hosts |
| CF authenticated owner | Overview/analytics/menu/editor opened; editor cancelled unsaved |
| Admin security | Ordinary CF owner denied; no production operator created |
| Media security | Both handlers reject absent/invalid sessions and foreign restaurant/dish; own private signing succeeds |
| Expiry | Expired session401, signed link400; new-session authorization200 |
| Browser errors |0 captured errors in tested customer and CF owner tabs |
| Holds / CLI | Both holds active; Wrangler/Vercel logged out and verified |

Vercel initially required authenticated compiled-output download. Official dashboard Output exports solved this without a protection bypass or new credentials. Strict byte verification exposed viewer/download formatting: small exports omit a final LF, HTML/icon normalize line endings. Final verifier allows only one terminal LF for scripts/styles, compares HTML exactly to preserved approved build with two generated asset filenames substituted, and icon exactly to preserved approved bytes. No broad empty-line comparison was accepted. Actual public byte hashes are in the evidence. No application/runtime workaround or rollback occurred.

Limitations: staging Android passes are founder-reported; fresh production physical placement is not claimed. Permission-denial recovery and iPhone Quick Look NOT TESTED; known model size issue deferred. Separate Vercel authenticated owner session and saving real edits were not re-tested; production operator/billing activation is excluded. No optimized image/model copy was published. Normal synthetic monitoring/backup scheduling remains inactive. Commercial Vercel eligibility, domain/email and first restaurant onboarding remain separate launch gates.

Next action: founder checks the released dish on Android; report placement and exit/relaunch, with permission denial separately marked. Do not repeat source merge/deploy or treat this report as approval for new production mutations.

Portable evidence: [execution ledger](../ai/evidence/2026-11-18-pr46-production-release.json), [CF hashes](../ai/evidence/2026-11-18-pr46-cloudflare-artifacts.json), [Vercel hashes](../ai/evidence/2026-11-18-pr46-vercel-artifacts.json). Final docs on fix/media-performance-staging; runtime source unchanged by handoff.
