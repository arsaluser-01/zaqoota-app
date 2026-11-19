# Backup activation readiness — 19 November 2026

## Verified release and boundaries

PR47 normal merge: 5b2e9a371d6db5e09e5ae702de31c03e7c6193d9. Tested runtime: c9c24c97ff0847b580fe6a451c567bc110da11f6. Handoff recovered from bb0491f388c0fdbb5402993e5782ebe0a14e203b into documentation-only fix/pr47-release-records. Cloudflare b6df2bfc-c02f-482d-9da8-37eadc8d7dc8; Vercel dpl_CZttcaNLTXByrDaVgDjKrtFujgNR. Current 32 static hashes match provider-verified release evidence. Both dashboards reloaded: Vercel “Don't build anything” / exit 0; Cloudflare production automatic disabled, preview branches None. No hosting/runtime/backend changes. No new production capture or scheduling authorization. Separate source branch fix/backup-exporter-readiness remains inactive; neither branch may be merged without approval.

## Historical recovery evidence, not current coverage

Snapshot 2026-11-13T22-51-40-064Z-e79157cc28480548 started 13 November 22:51:40 UTC = **14 November 03:51:40 Pakistan**, completed 22:52:47 UTC, source abgyyzuhsupcsvroxpfs.

| Check | Verified historical result |
|---|---|
| Database |16 application tables / 1,455 rows; 26 Auth tables / 59 rows / 2 original users |
| Storage |52 logical files, 326,323,107 source bytes; 27 unique hashes |
| Encryption |30 ciphertext files, 265,387,029 bytes; full R2 bundle 31 files, 265,387,070 bytes |
| Off-site |Private unique prefix; independent download, authenticated decryption/manifests and every file hash passed |
| Disposable recovery |42 table fingerprints/counts; 52 Storage hashes; 16 RLS tables; 66 valid constraints, 0 invalid |
| Application/security |Original-owner local magic link, target-only synthetic password login, menu RPC, private GLB signing/hash; foreign reads/updates/signing and anonymous private access denied |
| Cleanup |Zero remaining temporary roles and current/retired-OID sessions; cached pooler authentication eventually rejected |

[Portable recovery](../ai/evidence/2026-11-14-recovery.json), [readback](../ai/evidence/2026-11-14-release-backup-readback.json), [access evidence](backup-access-verification-20261114.md). Later readback is not a new capture.

**Snapshot contains 22 migration records; current production has 27.** It predates the five production migrations and newer activity. Historical success does not establish recovery of today's subscription/audit structures. Fresh capture and disposable rehearsal are required. Exports are not atomic across DB/Auth/Storage: use quiet window plus before/after inventories, abort on material drift. Original password/external OAuth/MFA/email, replacement-machine restore and physical AR were not comprehensively verified. Recovery disables outbound services/cron and binds locally; never restore over production automatically.

## Live infrastructure observed

- Read-only production inventory: 52 Storage objects / 326,323,107 bytes; 27 migrations; 2 Auth users; 0 CLI helper roles/sessions. No records/secrets published.
- R2 Standard restaurant-platform-backups: public access Disabled; 530.78 MB / 62 objects; dashboard $0.00 billable usage,120 Class A / 509 Class B this period. Historical prefixes preserved.
- No bucket lock or finished-snapshot expiration. Default seven-day multipart-abort rule affects unfinished uploads only. Tool --immutable is **not WORM** or protection from a stolen write token.
- Bucket-only backup-recovery-7d-replacement: Object Read & Write, expires **20 November 2026**. This scope can technically delete. No token revealed/renewed/created; no deletion commands used.
- Existing USB symmetric export and separate password-manager passphrase were founder-verified previously. E:/Zaqoota-recovery-key.encrypted.json is **not currently accessible**; not evidence of key loss. Reconnect and verify before next rehearsal; preserve old keys.
- Docker engine unavailable this session: no fresh service restore claimed.

## Inactive automation and explicit blocker

Reuse private GitHub Ubuntu Actions, existing R2 Standard and independent Healthchecks monitor. Template remains outside .github/workflows, no active schedule, opsrepo, secrets or hosting hook. Founder-only private operations repository, contents:read, pinned tools/actions, default-branch/manual gates, no PR triggers, artifacts or cache. Any repository writer can steal its secrets; Free does not imply enforced independent two-person review.

Each run creates AES-256-GCM key in memory, wraps with pinned offline RSA public recipient and signs envelope with Ed25519. Offline RSA private key never on runner; signer private key cannot decrypt old snapshots. Preserve old symmetric USB key AND new encrypted recipient packet, separately held passphrase and independent trusted signer public key. New production custody not configured.

New source candidate audits fixed expiring zaqoota_backup_reader, explicitly SETs managed supabase_read_only_user, rejects management tokens/default write-capable CLI credentials, expiry and grant drift. Whole-bucket pre-upload guard of 8,000,000,000 bytes aborts without deletion/paid fallback. Not a billing guarantee against other usage/concurrent writers.

**Provisioning BLOCKED, not proven:** postgres has CREATEROLE but no direct ADMIN grant for the managed read-only role. A staging NOLOGIN role/grant/ROLLBACK probe was rejected by automatic approval review because protected-data access grants need specific approval. Follow-up staging SELECT confirmed zero probe roles. Do not bypass via another transport, management PAT, primary password reset, postgres membership or wider grants/RLS changes. CLI 3.0.0 default minting is write-capable; supported temporary readonly API itself requires management database:write authority, not selected for unattended storage.

Read-only exporter accesses all tenant/Auth recovery material. Read-only sessions are defense in depth, not proof every SECURITY DEFINER function is harmless. Storage server/service credential bypasses RLS and can write; code uses only read/list, but custody requires explicit approval. No protected source credentials configured remotely.

## Cadence, retention, notifications and actual pricing

Propose Mon/Thu **07:17 PKT** / 02:17 UTC, 30-minute timeout/non-overlap, maximum four-day recovery-point objective. Founder must accept potential four-day data loss. Cron can delay/drop; no exact-time SLA. Retain all points initially; no pruning/lifecycle deletion. Monthly review and stop before 8 GB cap. Later minimum four weekly/three monthly policy and deletion require separate approval. Preserve historical points always in this scope.

Independent Healthchecks cron, two-hour grace; outbound empty-body start/fail/success. Test actual delivered failure AND deliberately missed-run alerts against synthetic check before activation. Dependency-injected sequencing is **not delivered notification evidence**. No public inbound backup trigger. Monitor, account and recipient are unconfigured; GitHub alerts supplemental.

| Component | Official allowance / estimate | Current decision |
|---|---|---|
| GitHub Free private Actions |$12 included compute/month; Linux $0.006/min. Nine 20-minute runs = $1.08 equivalent, estimated runtime |$0 incremental conditional on unused allowance; balance/spending controls unverified; no backup artifacts/cache |
| R2 Standard |10 GB-month, 1M Class A / 10M Class B free account-wide. Excess storage $0.015/GB-month, A $4.50/M, B $0.36/M; egress free |Existing 0.531 GB + 9 x 0.327 GB ~= 3.47 GB first month plus DB/envelopes; no indefinite-free claim |
| Supabase Free |5 GB uncached + 5 GB cached egress, 1 GB Storage, 500 MB DB; no automatic DB backup entitlement |9 full file exports ~= 2.94 GB uncached/month before DB/customer usage; remaining budget must be checked |
| Healthchecks Hobbyist |$0, 20 checks, 100 log entries/check |Unconfigured |
| Supabase Pro optional |From $25/month, first Micro covered; second active Micro in upgraded org ~+$10/month |No upgrade; daily DB backups exclude Storage |

Daily files alone~= 9.79 GB/month, above 5 GB uncached free; do not call daily full export free. More frequent commercial recovery may justify Pro, a separate billing decision. Initial $0 incremental is conditional, not quoted guaranteed cost.

Sources checked19November 2026: [GitHub](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [cron limits](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule), [private environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments), [R2](https://developers.cloudflare.com/r2/pricing/), [Supabase](https://supabase.com/pricing), [backup exclusions](https://supabase.com/docs/guides/platform/backups), [Healthchecks](https://healthchecks.io/pricing/), [temporary role API](https://supabase.com/docs/reference/api/v1-create-login-role).

## ONE conditional activation request — NOT authorized

1. **First gate: staging access feasibility.** Specifically approve a disposable NOLOGIN/NOINHERIT role in staging xhmjsqpegnmexqasjuvr, attempt the managed read-only role grant with INHERIT FALSE and SET TRUE, then ROLLBACK. Verify no role, grant or session remains. If unsupported or broader privileges are needed, STOP; no alternative credential path is approved. Only then provision an expiring staging exporter under the proven profile and test reads, denied writes/grant changes, expiry, failed/interrupted cleanup and hosted export. Remove disposable access afterward.
2. After source review and explicit merge approval, create the founder-only private operations repository with pinned, read-only workflow permissions, no hosting integration, no PR triggers and manual-only flags. Check remaining Actions quota and zero-spend controls. No production schedule yet.
3. Only after staging passes, approve production zaqoota_backup_reader: NOINHERIT, no object ownership, admin, write, schema-create or database-create rights; SET only the managed read-only role; maximum 30-day credential expiry with rotation. Do not modify primary passwords, app Auth, RLS or existing roles. If the provider cannot provision this safely, STOP.
4. Approve protected read/list use of the existing Storage credential, acknowledging its underlying write capability, and renewal of a bucket-only R2 token for at most 30 days. No management token on the runner, secrets in Git/chat/browser code or diagnostic artifacts. Preserve all old keys and objects.
5. Founder completes offline recipient and trusted signer custody: encrypted private packets on independent USB, passphrase separately. Configure an independent Healthchecks destination and authorize real synthetic failure/missed-run notifications. No app SMTP changes.
6. Start Docker. Complete a synthetic staging sealed export, independent R2 download and local restore with new offline custody. Verify database/Auth dependencies, file hashes, tenant denials, private access, disabled external services and actual alert delivery. Do not restore production data into hosted staging.
7. Capture a fresh production read-only snapshot of the current 27-migration schema and files, use a unique encrypted prefix, independently download and authenticate all hashes, then restore only to a fresh isolated local target. Check source consistency and access/session cleanup. No production restore or migration-history change.
8. **Only after every gate passes**, activate Mon/Thu 07:17 Pakistan cron, maximum four-day data-loss window, two-hour missed-run grace and 8 GB bucket cap. Retain all snapshots; no deletions. Verify the first scheduled run by independent readback and recovery. Review credentials, quotas and alerts monthly; rehearse disposable recovery quarterly and before major schema changes. Stop before insufficient allowance; no paid upgrade or overage fallback is authorized.

Abort on wider/unknown privileges, exposed secrets, inconsistent captures, encryption/readback/restore/alert failure or exhausted quotas. Disable schedule and approval flags, cancel pending jobs, revoke only newly provisioned exporter/token access and verify sessions. Preserve historical backups/keys. Never restore over production, drop records or weaken RLS as automatic rollback. Keep both application deployment holds and serving artifacts unchanged.

## Remaining launch requirements

P0: current-schema recovery, reliable scheduled captures/alerts, dedicated production operator with MFA and separately approved Admin acceptance. iPhone Quick Look is unverified; AR sizing remains separate/deferred. Brand/domain/verified owner email, commercial hosting eligibility/capacity, actual packages/manual payments/onboarding and incident ownership remain founder decisions. No new application feature or PR47 redeployment is needed here.
