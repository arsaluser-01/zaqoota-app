# Zaqoota project state

## AI Menu Import · 26 November 2026

- The AI menu import feature starts from main at 5b2e9a3. Staff and WhatsApp remain separate drafts #50 and #51.
- The owner dashboard accepts photos or PDFs, extracts text locally where usable, and sends bounded text or compressed JPEGs to a gated Supabase Edge Function. GPT-6 Luna uses structured output. Owner review, explicit selection, and confirmation precede an atomic save into existing categories and dishes. New dishes are saved unavailable.
- Migration 20261125215105_ai_menu_import.sql adds private feature settings, daily reservations and usage accounting, and idempotent save receipts. The database switch and the Edge setting MENU_IMPORT_ENABLED default off. The Edge Function reads MENU_IMPORT_OPENAI_KEY from its secret environment. The 3-per-restaurant and 30-global UTC-day defaults count failures and in-flight work.
- Mocked provider and mobile browser tests, synthetic PostgreSQL, TypeScript and the production build passed. Original source documents are not persisted. Production menu data was not accessed.
- Release gate: validate against an isolated full schema and deployed Edge runtime. Obtain approval for a small real English, Urdu and Roman Urdu extraction test matrix before authorizing release. No paid calls or hosted changes were performed.

## Prior release evidence

The structured summary describes the earlier release tracked in [state.json](docs/ai/state.json). It does not confer approval for this feature. Earlier PR47 observations are preserved in the [main snapshot](https://github.com/arsaluser-01/zaqoota-app/blob/5b2e9a371d6db5e09e5ae702de31c03e7c6193d9/PROJECT_STATE.md).

<!-- state-summary:start -->
- Verified state date: 2026-11-18T20:37:32.987Z
- Reviewed source baseline: 56d74cbf8ff0f00c733a51e710e5c7e7bd604750
- Production release: verified
- Release approval: granted
- Backup scheduling: inactive
<!-- state-summary:end -->
