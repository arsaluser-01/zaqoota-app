# Zaqoota project state

## Offers and meal bundles · 26 November 2026

- The isolated offers branch starts from main at 5b2e9a3. Staff, WhatsApp ordering and AI import remain separate drafts.
- Existing banner promotions are preserved. The promotions tab adds owner-only priced offers and bundles with optional badges, schedules, archive and duplication. Offers default disabled. Default scheduling timezone is Asia/Karachi and owners can enter another IANA timezone.
- Migration 20261125220441_menu_offers.sql adds one private restaurant-scoped table and scoped functions. A quote chooses the lowest eligible dish price without stacking, and a bundle shows savings only when it beats the current separately priced dishes. Prices use two-decimal currency rounding. The menu and existing local cart use the same quote.
- Local evidence: 15 focused tests, TypeScript, production build, synthetic PostgreSQL and mocked Edge at 360 px. The exact WhatsApp draft formatter accepted discounted and bundle-priced amounts. Combined checkout still needs the shared quote/cart refresh and bundle contents in its handoff message.
- Release gate: test against the isolated complete Supabase schema and reconcile checkout when joining the WhatsApp branch. No hosted migrations, deployment, merges or backups were performed.

## Prior release evidence

The structured summary covers the previous reviewed release in [state.json](docs/ai/state.json). Historical handover notes remain in the [main snapshot](https://github.com/arsaluser-01/zaqoota-app/blob/5b2e9a371d6db5e09e5ae702de31c03e7c6193d9/PROJECT_STATE.md).

<!-- state-summary:start -->
- Verified state date: 2026-11-18T20:37:32.987Z
- Reviewed source baseline: 56d74cbf8ff0f00c733a51e710e5c7e7bd604750
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->
