# Zaqoota project state

## Smart upselling · 26 November 2026

- The smart-upselling branch starts from main at 5b2e9a3. Staff, WhatsApp, AI Menu Import, and Offers remain separate drafts.
- Owner-only settings control category and dish pairings, priority, featured fallback, exclusions, and preview. Recommendations start disabled. Customers see up to three suggestions in dish details and the local cart.
- Migration 20261125222022_smart_upselling.sql adds one private RLS-enabled settings table and scoped RPCs. The published menu receives only the decision inputs it needs. Prices, photos, and cart quantities come from existing menu data and controls. No telemetry or paid infrastructure was added.
- Local verification includes 16 focused tests, TypeScript, the production build, synthetic PostgreSQL, mocked 360 px Edge, and compatibility fixtures using the unchanged WhatsApp formatter and Offers projection.
- For Offers integration, expose stable component IDs on the existing eligible quote, preserve its price and genuine savings, and account for bundle contents in cart coverage by dish ID. Route the upgrade card to explicit bundle review. When combining with WhatsApp, keep the current repricing and bundle description requirements.
- Release gate: verify the migration against the full isolated Supabase schema. No hosted changes were made.

## Prior release evidence

The structured summary covers the previous release tracked in [state.json](docs/ai/state.json). Historical handover notes remain in the [main snapshot](https://github.com/arsaluser-01/zaqoota-app/blob/5b2e9a371d6db5e09e5ae702de31c03e7c6193d9/PROJECT_STATE.md).

<!-- state-summary:start -->
- Verified state date: 2026-11-18T20:37:32.987Z
- Reviewed source baseline: 56d74cbf8ff0f00c733a51e710e5c7e7bd604750
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->
