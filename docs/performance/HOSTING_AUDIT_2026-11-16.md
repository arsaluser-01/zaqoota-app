# Hosting, capacity and cost audit — 16 November 2026

## Decision

Recommend Cloudflare Pages for the static production frontend. It had lower measured HTML latency on the founder's connection and avoids Vercel Pro's commercial hosting expense. This is **not a finding that Cloudflare is universally faster**: Vercel won the small simulated-mobile LCP sample. The larger problems are shared Supabase media delivery, image bytes and JavaScript, which changing frontend hosts will not remove.

**1,000 simultaneous requests remain unverified.** Restaurant count does not establish capacity. One hundred small menu-only HTTP visitors passed; fifty simultaneous media-heavy visitors already had poor tail latency. Neither result proves 1,000 full browser visits or AR downloads. No aggressive production load test was run.

Frozen runtime: `93db1a96f19299166d65208a110f16e446d99558`. Main reference: `ca415ee4ae656cb0ad5e131d3de39ea56920102d`. Detailed sanitized observations and sample arrays: [evidence](../ai/evidence/2026-11-16-hosting-audit.json). [Cost inputs and calculations](HOSTING_COST_SCENARIOS.json).

## Location and method

User confirmed this Windows computer is in Faisalabad, Pakistan, on StormFiber home Wi-Fi. Routing/VPN was not independently verified. These are actual home-broadband measurements, **not actual cellular or phone measurements**. Both Supabase projects are in Seoul (`ap-northeast-2`).

Twenty alternating fresh curl connections per frontend measured HTTP/1.1 timings. OS DNS/TLS caches were not flushed; no CDN cache was purged. Twenty separate read-only menu RPC requests measured the shared backend. Three bounded production model downloads and normal authorization requests measured media separately. Two visible desktop dish diagnostics checked inline rendering; no camera launch. Ordinary app observations can create normal analytics/admission counters; no restaurant content or security settings were changed.

Official Lighthouse 12.8.2 used isolated Chrome profiles: three actual-network desktop runs and three simulated mobile runs per host. Mobile simulation: 150 ms RTT, 1,600 kbps and 4x CPU slowdown. Analytics ingestion was blocked during Lighthouse. A Google Fonts stylesheet failed in inspected desktop traces, so these runs may use fallback typography. Browser HTTP/2 and curl HTTP/1.1 results should not be conflated. Small samples are exploratory, not service-level guarantees.

## Frontend observations

| Measure | Cloudflare | Vercel |
|---|---:|---:|
| DNS median, n=20 | 16.7 ms | 14.6 ms |
| TCP establishment median | 36.8 ms | 41.9 ms |
| TLS handshake median | 47.1 ms | 115.2 ms |
| HTML TTFB median / empirical p95 | 158 / 202 ms | 251 / 344 ms |
| HTML total median | 159 ms | 251 ms |
| Compressed entry JavaScript | 504,697 bytes | 504,540 bytes |
| Compressed CSS | 13,654 bytes | 14,117 bytes |
| Desktop LCP median, n=3 | 1.75 s | 2.09 s |
| Desktop LCP range | 1.71–1.90 s | 1.99–2.67 s |
| Simulated mobile LCP median, n=3 | 10.20 s | 7.63 s |
| Simulated mobile LCP range | 7.60–11.30 s | 6.05–7.77 s |
| Desktop FCP / TBT median | 762 / 277 ms | 924 / 0 ms |
| Simulated mobile FCP / TBT median | 3,971 / 135 ms | 4,013 / 114 ms |
| CLS in these lab runs | 0 | 0 |

No field Core Web Vitals or INP were collected. TBT is not INP. Do not compute LCP p95 from three runs. The opposite mobile and desktop rankings prevent a confident universal speed ranking.

Cloudflare response identifiers showed LHE/KHI edges; Vercel showed bom1 and HIT on all 20 HTML samples. Cloudflare did not expose a comparable cache-hit header. Hashed JS/CSS on both used `public,max-age=0,must-revalidate`. Vercel conditional revalidation returned 304 with zero body in 263 ms. A retained-profile Lighthouse warm-cache attempt transferred essentially the same bytes as its cold attempt; effective browser cache reuse was **not established**, rather than proven broken. No forced cold-POP test was achieved.

Actual entry SHA-256: Cloudflare `22c53a46304a98f730271a2cc802d618afa17f2090781f52b1c8bbe64812ecb1`; Vercel `58a8b39306e456cce8173572f24bf284ef003c279ae45702e712f0091537269d`. Provider bundles differ and match the previously recorded provider-specific frozen artifacts.

In one desktop filmstrip per host, the menu was still loading at 1,500 ms and the first dish name/price card was visible at 1,875 ms: visibility lies in **(1,500, 1,875] ms**, not an exact paint timestamp. The menu fetch completed at 1,259 ms Cloudflare / 1,324 ms Vercel, which is only a data-ready lower bound. These filmstrip times must not be substituted for simulated-mobile LCP.

## Shared backend and media

| Observation | Result | Scope |
|---|---:|---|
| Public menu RPC median / empirical p95 | 274 / 316 ms | 20 requests, shared backend |
| Warm SQL execution | 6.4 ms | One read-only EXPLAIN ANALYZE, not concurrency capacity |
| Visitor-session authorization | 444–1,412 ms | Three samples |
| Model signing authorization median | 1,449 ms | Three samples |
| Model download median | 2,527 ms | Three 8,500,524-byte transfers |
| Visible inline diagnostic, Cloudflare | 3,387 ms authorization + 2,571 download + 869 readiness | One desktop observation |
| Visible inline diagnostic, Vercel | 2,823 ms authorization + 2,649 download + 195 readiness | One desktop observation |

Readiness includes decoding/rendering, not a pure GPU benchmark. Different desktop observations are not proof of a hosting effect. All three fresh signed model downloads were cache MISS; fresh signed URLs and private access limit naive caching. Public poster repeat fetches were HIT and improved from 253–336 ms to 122–137 ms, but still transferred image bytes. Gallery authorization was tested separately without downloading the entire gallery.

The four-dish menu transferred about **3.38 MB** on a cold browser load; images accounted for about **2.85 MB**, including one **1.60 MB PNG**. The main decoded JavaScript is **1.84 MB**. Lighthouse estimated about 360 KB of the 505 KB transferred entry script unused on this route and about 2.74 MB potential responsive-image savings; these are audit opportunities, not validated achievable savings.

Source inspection found one menu fetch plus its CORS preflight, not duplicate actual menu RPCs. `src/main.tsx` eagerly imports model-viewer; `src/App.tsx` statically imports owner routes, while Admin is lazy. Photos have lazy loading but lack responsive sizing. Opening one 3D dish automatically prepares that model, even without an eventual AR launch; the menu does not download every model. No heap/GPU or memory-leak measurement was made.

## Bounded isolated staging load

Only synthetic stage-a data was used, on staging project `xhmjsqpegnmexqasjuvr`, with a separate staging frontend verified to reference staging rather than production. The fixture is a one-dish, roughly 900-byte menu with a tiny model: **not production-scale content**. HTTP generators are not rendering phones. Each wave was a finite burst, not sustained capacity testing.

| Workload | Concurrency | Requests | Visitor median / p95 | Result |
|---|---:|---:|---:|---|
| HTML + menu RPC | 10 | 20 | 739 ms / not reported | All 200 |
| HTML + menu RPC | 50 | 100 | 548 / 638 ms | All 200 |
| HTML + menu RPC | 100 | 200 | 946 / 1,002 ms | All 200 |
| HTML, RPC, session, event, model + gallery admission | 10 | 60 | 4.65 s / not reported | All 200 |
| Same media-heavy workload | 50 | 300 | 10.10 / 11.26 s | All 200, too slow for good UX |
| Same media-heavy workload | 100 | Incomplete | Not a valid result | Interrupted; exclude from passed tests |

At 50 media-heavy visitors, model admission p95 was 9.43 s and gallery admission p95 9.39 s; RPC p95 was 3.21 s. The 100 menu-only burst completed in 1.13 seconds, observed 176.5 requests/second across the burst. That is **not a sustained server throughput rating** and includes one generator/network's behavior.

Safety limitation: cancellation intended to stop the heavy sequence reached it after the scheduled 100-visitor wave had already begun. Catalog reconciliation found total 160 sessions, 81 events, 81 model admissions and 78 gallery admissions across the heavy sequence; the partial 100 wave accounts for 100/21/21/18 respectively. No valid third-wave HTTP distribution was retained. No further heavy burst was run. A future load tool should enforce the latency abort automatically before scheduling the next wave.

Afterward, snapshots showed zero active queries, lock waits or deadlocks, and zero temporary bytes. Backends rose from 7 to 20 against `max_connections=60`. Cumulative rollback counts rose by eight, not conclusively attributable to this test. CPU/RAM and continuous saturation telemetry were unavailable; these snapshots cannot prove spare capacity during peaks.

A separate 17-request fairness test, within one stable minute, allowed 12 same-diner model authorizations and correctly returned one 429 above the limit. That diner's gallery request and a second diner's model request on the same IP both returned 200. Expected protective 429 responses are not infrastructure failures. No bulk fixture-model downloads were used.

## What 100 restaurants and 1,000 requests mean

One hundred restaurants can be mostly idle or generate a sudden concentrated burst. One thousand small cached static requests differ greatly from 1,000 menu RPCs, authorized dish openings or model downloads. One thousand copies of the measured model alone transfer **8.50 GB**, before photos, authorization and retries. Browser requests also do not map one-to-one to database connections.

Cloudflare static delivery is unlikely to be the first concern at this size, but no 1,000-concurrent capacity guarantee was established. Keep the existing multi-tenant design; first reduce media bytes and profile authorization, then benchmark representative staging content with provider resource telemetry and explicit larger-test limits. Upgrade database compute only when those measurements justify it. Supabase Pro adds quotas and operational benefits; it does not itself prove 1,000-user capacity. Do not add sharding, Redis or one backend per restaurant speculatively.

## Current official pricing and constraints

Prices checked 16 November 2026, USD before tax/FX. No subscription was purchased or billing settings changed.

| Service | Published starting cost / relevant limits |
|---|---|
| Cloudflare Pages Free static SPA | $0 static delivery; static asset requests free/unlimited when not invoking Functions. 500 builds/month, 20,000 files, 25 MiB/file. Models remain in Supabase. |
| Workers Paid | $5/account/month minimum; 10M dynamic requests and 30M CPU-ms included, then $0.30/M requests and $0.02/M CPU-ms. Not needed for the present static SPA. |
| Vercel Hobby | Current project shows Hobby. Personal/noncommercial restriction makes it unsuitable for paying restaurant operation. |
| Vercel Pro | $20/month assuming one paid seat; current Flat Rate CDN includes 1M requests/1 TB. Additional $20 tier covers 10M requests/50 TB. Confirm actual account eligibility/configuration before purchase. |
| Supabase Free | 500 MB DB, 1 GB Storage, 5 GB uncached and separately 5 GB cached egress, 500K Edge invocations, 50K Auth MAU. Two active Free projects; inactivity pausing applies. |
| Supabase Pro | From $25/month with compute credit covering one Micro; preserving a second active Micro staging project is about $35/month total baseline. 8 GB DB/project, 100 GB Storage, separate 250 GB uncached + 250 GB cached egress, 2M Edge invocations. |

Sources: [Pages pricing](https://developers.cloudflare.com/pages/functions/pricing/), [Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Vercel pricing](https://vercel.com/pricing), [Flat Rate CDN](https://vercel.com/docs/pricing/flat-rate-cdn), [Hobby terms](https://vercel.com/legal/terms), [Supabase pricing](https://supabase.com/pricing), [compute credits](https://supabase.com/docs/guides/platform/compute-and-disk).

Vercel's flat-rate tier can move upward next billing cycle under its terms; do not interpret it as unlimited permanently fixed $20 hosting. Its frontend CDN does not cover GLB/image bytes served by Supabase. See [Vercel service terms](https://vercel.com/legal/service-terms). Supabase cached and uncached allowances are independent: unused cached allowance does not offset uncached overage; [egress documentation](https://supabase.com/docs/guides/platform/manage-your-usage/egress).

### Explicit planning scenarios, not invoices

Per restaurant/month: 3,000 menu visits; four frontend requests and 0.521 MB frontend transfer per visit; 2.85 MB images + 0.008 MB metadata; 40% open one 3D dish and automatically download an 8.500524 MB model; 20% launch AR. Budget 3.42 Edge calls, 1.62 analytics events, one menu RPC and approximately six backend operations per visit. Stored files allowance 0.15 GB/restaurant includes original/optimized copies. All Supabase egress is conservatively priced uncached; real cache billing mix is unknown. Model downloads are charged to preparation, **not only AR taps**.

| Restaurants | Visits/month | Supabase egress estimate | Edge calls | Cloudflare + Supabase | Vercel Pro + Supabase |
|---|---:|---:|---:|---:|---:|
| 1 | 3,000 | 18.8 GB | 10,260 | $35 | $55 |
| 5 | 15,000 | 93.9 GB | 51,300 | $35 | $55 |
| 20 | 60,000 | 375.5 GB | 205,200 | $46.29 | $66.29 |
| 50 | 150,000 | 938.7 GB | 513,000 | $96.99 | $116.99 |
| 100 | 300,000 | 1,877.5 GB | 1,026,000 | $181.47 | $221.47 |

Totals preserve both production and staging Micro projects. Subtract $10 if only one Micro project is retained. At 100 restaurants, the model assumes Vercel's additional $20 CDN tier because 1.2M frontend requests exceed its 1M base. Costs include Supabase uncached egress above 250 GB at $0.09/GB. Cached overage is $0.03/GB, Storage above inclusion $0.0213/GB and Edge above inclusion $2/M; none of the latter two overages are reached in these examples. Larger compute, tax, FX, email/domain, backup runner, alerts, labor and unrelated account usage are excluded. No actual monthly consumption or invoice was obtained.

Under these current-byte assumptions even one restaurant exceeds Free egress; restaurant count alone is not a pricing threshold. As an **unimplemented sensitivity**, 0.5 MB images and a 3 MB model with 40% preparation would reduce 300K visits to about 512 GB rather than 1,877 GB. Appearance/security must pass before claiming those savings.

Current measured metadata footprint: DB 14.85 MB; 52 Storage objects totaling 326.3 MB. These are catalog snapshots, not billing totals. Analytics currently has 1,160 detail rows and a 311 KB relation including indexes; linear growth is only a rough planning signal, not a validated storage forecast. Auth MAU concerns signed-in owners, not every anonymous diner session.

Recommend Supabase Pro before sustained paying AR usage under the measured byte profile. Review sooner at 400 MB DB, 0.8 GB Storage, 4 GB in **either** Free egress bucket or 400K Edge invocations, or when reliability/backup needs require it. These 80% review points are operational recommendations, not provider hard limits. Pro database backups do not back up Storage file bytes: preserve the verified R2/USB process; [backup limitations](https://supabase.com/docs/guides/platform/backups). Pro Smart CDN also does not make every fresh signed URL warm or immediate revocation automatic; [Smart CDN](https://supabase.com/docs/guides/storage/cdn/smart-cdn).

## Five improvements worth evaluating first

1. Resize/compress the measured 1.60 MB poster and use responsive image copies. Preserve originals and verify visual quality; this is the smallest first change.
2. Split eager model-viewer and owner-route JavaScript from the customer menu. About 505 KB compressed entry JS and the unused-code audit justify a focused experiment, not wholesale rewriting.
3. Profile the session → signing path and staging authorization tail latency. Preserve trusted-IP/session validation and shared-IP fairness; do not cache privileged authorization responses or remove protections for speed.
4. Reduce only oversized model copies after appearance/scale validation. The representative 8.50 MB download and 2.53-second median transfer remain material regardless of frontend CDN.
5. Test long-lived immutable caching for genuinely content-hashed assets in an isolated preview. Current max-age=0 causes revalidation; keep HTML updateable. Existing warm-cache evidence is insufficient to claim a quantified gain.

No application changes were implemented in this audit. Retain one canonical commercial frontend after separately approved URL/Auth/QR checks; a second actively marketed host provides little performance benefit and splits testing. Preserve recoverable artifacts. Vercel Hobby is not an appropriate paying-production fallback unless its commercial eligibility is resolved.

## Preservation, limitations and handoff

Both dashboard holds were reread: Vercel “Don't build anything” / `exit 0`; Cloudflare automatic production builds disabled, previews None. No settings changed. Historical serving IDs remain recorded as Cloudflare `287e6eaa-38d5-4656-8f94-5bd77e11ff2d`, Vercel `dpl_5qEvRhhfctGx69sJjG7GXAtq4KAh`; deployment identities were not freshly reread in this audit and HTTP 200 is not substitute identity proof. Public artifacts and menus were fetched successfully. All three published menu hashes matched the previous baseline; counts remained 3 restaurants / 8 dishes / 16 models / 52 Storage objects / 27 migration records.

Production content, migrations, access controls, paid plans, hosting configuration and deployments were unchanged. Normal test visits/authorization counters are disclosed above. No completed 100-media-heavy or 1,000-user result, actual cellular benchmark, physical-device AR verification, independent field CWV, provider CPU/RAM graph or cost invoice exists for this audit. Existing physical AR scale failure and unverified iPhone/permission recovery remain separate launch blockers.

**Next action:** obtain scoped approval to prepare and visually validate a resized copy of the oversized poster in isolated staging, preserving the original and withholding production publication. No hosting migration or paid upgrade is authorized by this recommendation.
