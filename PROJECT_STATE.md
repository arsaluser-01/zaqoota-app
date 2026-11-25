# Zaqoota project state

## WhatsApp ordering · 26 November 2026

- Branch feature/whatsapp-ordering starts from main at 5b2e9a3. Staff table service is tracked separately in [draft PR #50](https://github.com/arsaluser-01/zaqoota-app/pull/50).
- The customer flow reuses the restaurant-scoped cart and local selection fallback. Owners configure a Pakistani WhatsApp mobile number and enabled order types. The customer reviews current menu prices and manually sends the message in WhatsApp. The restaurant confirms the order.
- Migration 20261125212702_whatsapp_ordering.sql adds a private settings table, owner-scoped RPCs and a published-and-enabled public lookup. Ordering defaults to disabled. No order records are stored.
- Local evidence: 24 unique focused tests, TypeScript and production build passed. Synthetic PostgreSQL verified tenant permissions and public visibility. Mocked Edge at 360 px verified owner settings and preview, cart isolation, prices, touch targets, and the generated link.
- Review gate: verify the migration against an isolated Supabase schema and test the WhatsApp handoff on a physical phone before requesting deployment approval. No hosted migration, merge, deployment or backup was performed.

## Prior release evidence

The machine-readable summary below describes the prior release recorded in [state.json](docs/ai/state.json). It does not grant approval for this feature. Historical PR47 notes are preserved in the [main snapshot](https://github.com/arsaluser-01/zaqoota-app/blob/5b2e9a371d6db5e09e5ae702de31c03e7c6193d9/PROJECT_STATE.md).

<!-- state-summary:start -->
- Verified state date: 2026-11-18T20:37:32.987Z
- Reviewed source baseline: 56d74cbf8ff0f00c733a51e710e5c7e7bd604750
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->
