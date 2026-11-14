# Local ordering integration lab — synthetic only

Run from repository root:

```powershell
node prototypes/corporate-lemon/server.mjs
node --test prototypes/corporate-lemon/service.test.mjs
```

Open http://127.0.0.1:4178/ . Requires a current Node runtime; no installation, environment variables, keys or external services. Server binds only loopback and rejects foreign Host/Origin, missing demo cookies, non-JSON or oversized submissions. CSP permits only same-origin assets/connections. It never contacts Corporate Lemon or Supabase. Do not expose through a tunnel, deploy, put real data in it or use it to receive customers' orders.

Choose quantities/options/table, confirm synthetic review and submit to the mock receiver. Try the timeout scenario, check receipt, then explicitly simulate restaurant acceptance. A definite pre-send failure can retry the same order; ambiguous delivery cannot blindly resend. Acceptance and rejection are mock states, and payment always stays unpaid. Controls labelled mock/simulate belong only to this demonstration.

## Scope and limits

- `service.mjs`: integer server pricing, synthetic item/location/table mapping, immutable first request, per-restaurant/visitor idempotency, concurrency coalescing, guarded reads, receipt lookup and sanitized audit events.
- `server.mjs`: separate loopback-only Node application; not imported by React, Vite, Edge functions, GitHub workflows or production configuration.
- `client.mjs`, HTML/CSS: standalone synthetic review/status demonstration with green/gold light/dark themes. Existing React cart/components are inspected references, not altered.
- Tests cover12 cases including20 concurrent identical requests, tenant/visitor denial, prices/options/stock, timeouts, safe retry, explicit acceptance and HTTP restrictions.

**Not production security:** the demo mints a synthetic visitor context, not Supabase Auth or a real table grant. Only demo-a has a catalog; demo-b is a denial fixture. In-memory orders, sessions, idempotency and audit disappear on restart; reload starts another session. No durable queue, recovery, background dispatcher, signed callback, real inventory reservation, rate/abuse protection, payment or vendor adapter. These need separately reviewed implementation. Zero real vendor payload compatibility is claimed.

Known HTTP tests use Node `http.request` for Host spoofing because current fetch normalizes that header. The retry Promise is omitted from serialized order views; both issues were caught/corrected during local tests.

See [findings and proposed architecture](../../docs/integrations/CORPORATE_LEMON_RESEARCH.md), [vendor inquiry](../../docs/integrations/CORPORATE_LEMON_VENDOR_INQUIRY.md) and [future acceptance plan](../../docs/integrations/CORPORATE_LEMON_ACCEPTANCE.md).
