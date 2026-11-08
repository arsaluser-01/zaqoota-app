# Stage 1 implementation and verification — 8 November 2026

**Implementation and testing have advanced; pilot sign-off remains open.** This dated status supersedes unresolved/unknown labels in the historical 7 November audit where the evidence below resolves them. The initial audit-only change received a delegated read-only review with no actionable findings. That review was not a review of these later fixes.

## Source and deployment status

Every independent fix started from latest `main` on its own branch. The combined source is on `feature/stage-1-integration-preview`; it does not authorize merging all remaining changes to main. Only the private-model rollout was explicitly approved for merge, through [PR #18](https://github.com/arsaluser-01/zaqoota-app/pull/18), merge commit `0068251`.

| Work | Branch / head | Current status |
|---|---|---|
| Archived gallery authorization | `fix/gallery-archive-visibility` / `99dbcbc` | Deployed in the testing project; archived/unavailable/draft/foreign requests denied |
| Branding limit | `fix/branding-upload-limit` / `7bf0dcd` | Backend set to 5 MiB; exact boundary, oversize, MIME and tenant checks passed |
| Saved selection reconciliation | `fix/local-selection-reconciliation` / `cb09aeb` | Code/tests pushed; included in integration preview, not main yet |
| Private GLB/USDZ delivery | `fix/private-model-delivery` / `f5b68b1` | PR #18 merged; main rendered signed models before and after private cutoff |
| Internal helper permissions | `fix/backend-helper-execute-grants` / `eeba834` | Applied; public app/owner RPC grants retained and authenticated updates still work |
| Table-label analytics | `fix/table-context-analytics` / `f51ead9` | Backend applied and real HTTP fixture checks passed; frontend included in integration preview |
| Stable QR origin/code | `fix/stable-qr-identity` / `bd19b29` | Immutable-code trigger applied and rollback-only tests passed; canonical URL UI in preview |
| Approved retention / drop monitoring | `fix/analytics-retention-rate-limits` / `903de2f` | Applied after explicit approval; 12-month detail, preserved summaries, configurable cap and active daily schedule verified |
| Migration recovery | `fix/backend-migration-recovery` / `853675b` | 21 applied migrations recovered with stable hashes; clean SQL replay remains unverified |
| Auth URLs / recovery API | `fix/auth-redirect-configuration` / `661fa14` | Approved settings saved and reloaded; recovery API checks passed; real email delivery still unverified |

## Product decisions retained

- No online ordering, payment, staff queue or kitchen workflow was added. The cart remains a local selection/estimated-price preview.
- Existing 3D upload/review/approval behavior is unchanged. Trusted binary-content validation and a new approval workflow remain deferred by the owner; signing is not binary validation.
- Gallery and model buckets are private. Customer model authorization requires a published restaurant, available/non-archived dish, and an approved active model of that dish. Temporary links expire after 900 seconds; client renewal, retry and explicit AR gestures preserve photo fallback.
- Private delivery is not DRM. Models must reach the device for 3D/AR, and a recipient can extract/copy received bytes. Public logos/covers remain public; known image links can persist after unpublish, and already issued signed links remain usable until expiration.
- Existing published models were not automatically replaced by simplified variants. There are four active GLBs totaling about 98.28 MiB, with a maximum of 34.05 MiB. Optimized customer-facing copies need visual-accuracy and AR compatibility checks; protect original source assets and do not claim mobile performance targets have been met.

## Verification performed

- Combined source: TypeScript passed, **17 test files / 94 tests passed**, production build passed. Existing large bundle warning remains (~1.80 MB before gzip).
- Public API/media/deployment smoke: **20 checks passed**, saved in `stage1-integration-smoke.json`.
- Real isolated HTTP checks used two disposable Auth accounts and restaurants: own CRUD, cross-tenant read/insert/update/delete/membership/link denials, covers/gallery/branding, GLB/USDZ upload, existing model publication, owner signing and customer signed media all passed.
- After the private cutoff, public model URLs were denied while signed GLB/USDZ reads succeeded. A formerly public URL for an existing published model also returned HTTP 400. See `private-model-cutoff-results.json`.
- Gallery and model endpoints denied archived, unavailable, unpublished and wrong-restaurant dishes. These now have real fixture evidence, not just inspected source.
- Auth Site URL is `https://zaqoota-app.vercel.app`. Its `/owner` and `/reset-password` callbacks, plus the two localhost equivalents, are saved alongside the two old entries. Recovery API checks verified redirect, token exchange, fixture password update, subsequent login, one-time token semantics and global sign-out. No real-user messages were sent.
- Retention rollback-only fixtures verified 240 recorded / 5 dropped from 245 attempts, a configured 3-event cap with 2 drops, 12-month expiry of new detail, preservation of protected legacy rows, and retained daily/monthly counts. All 927 pre-install events remained and were backfilled into both summary totals. Client roles cannot access the private analytics schema/functions.
- Daily maintenance is active at `0 2 * * *` UTC (07:00 Karachi). The first scheduled run and actual 24-hour counter expiry have not yet been observed. Existing event IDs and media-counter minutes are protected from the new retention policy.
- Recovery preparation copied and hash-verified 21 historical SQL migrations into an empty temporary workspace without applying SQL. History is intentionally outside the normal migration folder to avoid accidental replay or filename/version repair against the existing database.
- All disposable accounts/restaurants/assets were cleaned up. Original business-record counts remain 2 restaurants, 2 users, 8 dishes, 4 gallery records and 12 model records. The fixture broker's latest handler returns HTTP 410 and contains no admin operations.

## Remaining acceptance gates

1. Real iPhone Safari Quick Look and Android Chrome/Scene Viewer/WebXR: first launch, resume, expired-link recovery, permissions denied, unsupported device and weak-network fallbacks. No physical devices were available to certify these.
2. A controlled mailbox: signup confirmation and actual reset-email delivery/browser-click flow. API recovery success does not establish SMTP deliverability.
3. Observe the first daily maintenance run and review recorded drop rates before changing the configurable cap. The quota is a basic volume control, not complete bot protection; media IP hashing remains pseudonymous and needs gateway/key-rotation review.
4. Clean, disposable database restore/replay plus Auth/Storage byte recovery. Existing testing data must not be reset to perform this rehearsal.
5. Optimized customer model derivatives, mobile-data performance, QR scans on real phones, and the final domain/printing decision. The stable Vercel address is configured; no custom domain purchase or physical print validation is claimed.
6. Leaked-password protection remains unavailable on the current Free plan (Pro required). No billing changes were made. Minimum password settings were not changed blindly through a redacted control.
7. Review/merge the remaining frontend/source branches when ready. Existing informational index advisories were not used as justification to drop indexes or alter unrelated schema during this security batch.

## Local work and safety

The user's pre-existing state-document edits were restored, and the untracked SRS draft was preserved without committing it. Environment files and credential values were not committed. Temporary generated secrets were not retained in repository files. Main was changed only through the explicitly approved PR; no direct or force push was used.

Detailed evidence: `STAGE_1_BACKEND_SECURITY_AUDIT.md`, `private-model-delivery.md`, `analytics-retention-rate-limits.md`, `analytics-retention-verification.json`, `auth-redirect-configuration.md`, `auth-recovery-results.json`, and `backend-recovery-runbook.md`.
