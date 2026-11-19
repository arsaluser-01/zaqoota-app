# Backup activation readiness — 19 November 2026

## Verified release and boundaries

PR47 normal merge: 5b2e9a371d6db5e09e5ae702de31c03e7c6193d9. Tested runtime: c9c24c97ff0847b580fe6a451c567bc110da11f6. Handoff recovered from bb0491f388c0fdbb5402993e5782ebe0a14e203b into documentation-only fix/pr47-release-records. Cloudflare b6df2bfc-c02f-482d-9da8-37eadc8d7dc8; Vercel dpl_CZttcaNLTXByrDaVgDjKrtFujgNR. Current32 static hashes match provider-verified release evidence. Both dashboards reloaded: Vercel “Don't build anything” / exit0; Cloudflare production automatic disabled, preview branches None. No hosting/runtime/backend changes. No new production capture or scheduling authorization. Separate source branch fix/backup-exporter-readiness remains inactive; neither branch may be merged without approval.

## Historical recovery evidence, not current coverage

Snapshot 2026-11-13T22-51-40-064Z-e79157cc28480548 started13 November22:51:40UTC = **14 November03:51:40 Pakistan**, completed22:52:47UTC, source abgyyzuhsupcsvroxpfs.

| Check | Verified historical result |
|---|---|
| Database |16 application tables /1,455rows;26Auth tables /59rows /2original users |
| Storage |52logical files,326,323,107source bytes;27unique hashes |
| Encryption |30ciphertext files,265,387,029bytes; fullR2 bundle31files,265,387,070bytes |
| Off-site |Private unique prefix; independent download, authenticated decryption/manifests and every file hash passed |
| Disposable recovery |42table fingerprints/counts;52Storage hashes;16RLS tables;66valid constraints,0invalid |
| Application/security |Original-owner local magiclink, target-only synthetic password login, menuRPC, privateGLB signing/hash; foreign reads/updates/signing and anonymous private access denied |
| Cleanup |Zero remaining temporary roles and current/retired-OID sessions; cached pooler authentication eventually rejected |

[Portable recovery](../ai/evidence/2026-11-14-recovery.json), [readback](../ai/evidence/2026-11-14-release-backup-readback.json), [access evidence](backup-access-verification-20261114.md). Later readback is not a new capture.

**Snapshot contains22migration records; current production has27.** It predates the five production migrations and newer activity. Historical success does not establish recovery of today's subscription/audit structures. Fresh capture and disposable rehearsal are required. Exports are not atomic across DB/Auth/Storage: use quiet window plus before/after inventories, abort on material drift. Original password/externalOAuth/MFA/email, replacement-machine restore and physicalAR were not comprehensively verified. Recovery disables outbound services/cron and binds locally; never restore over production automatically.

## Live infrastructure observed

- Read-only production inventory:52Storage objects /326,323,107bytes;27migrations;2Auth users;0CLI helper roles/sessions. No records/secrets published.
- R2 Standard restaurant-platform-backups: public access Disabled;530.78MB /62objects; dashboard $0.00 billable usage,120ClassA/509ClassB this period. Historical prefixes preserved.
- No bucket lock or finished-snapshot expiration. Default seven-day multipart-abort rule affects unfinished uploads only. Tool --immutable is **not WORM** or protection from a stolen write token.
- Bucket-only backup-recovery-7d-replacement: ObjectRead&Write, expires **20 November2026**. This scope can technically delete. No token revealed/renewed/created; no deletion commands used.
- Existing USB symmetric export and separate password-manager passphrase were founder-verified previously. E:/Zaqoota-recovery-key.encrypted.json is **not currently accessible**; not evidence of key loss. Reconnect and verify before next rehearsal; preserve old keys.
- Docker engine unavailable this session: no fresh service restore claimed.

## Inactive automation and explicit blocker

Reuse private GitHub Ubuntu Actions, existing R2 Standard and independent Healthchecks monitor. Template remains outside .github/workflows, no active schedule, opsrepo, secrets or hosting hook. Founder-only private operations repository, contents:read, pinned tools/actions, defaultbranch/manual gates, no PR triggers/artifacts/cache. Any repository writer can steal its secrets; Free does not imply enforced independent two-person review.

Each run creates AES-256-GCM key in memory, wraps with pinned offline RSA public recipient and signs envelope with Ed25519. Offline RSA private key never on runner; signer private key cannot decrypt old snapshots. Preserve old symmetric USB key AND new encrypted recipient packet, separately held passphrase and independent trusted signer public key. New production custody not configured.

New source candidate audits fixed expiring zaqoota_backup_reader, explicitly SETs managed supabase_read_only_user, rejects management tokens/default write-capable CLI credentials, expiry and grant drift. Whole-bucket pre-upload guard8,000,000,000bytes aborts without deletion/paid fallback. Not a billing guarantee against other usage/concurrent writers.

**Provisioning BLOCKED, not proven:** postgres has CREATEROLE but no direct ADMIN grant for the managed read-only role. A staging NOLOGIN role/grant/ROLLBACK probe was rejected by automatic approval review because protected-data access grants need specific approval. Follow-up staging SELECT confirmed zero probe roles. Do not bypass via another transport, management PAT, primary password reset, postgres membership or wider grants/RLS changes. CLI3.0.0 default minting is write-capable; supported temporary readonly API itself requires management database:write authority, not selected for unattended storage.

Read-only exporter accesses all tenant/Auth recovery material. Read-only sessions are defense in depth, not proof every SECURITY DEFINER function is harmless. Storage server/service credential bypassesRLS and can write; code uses only read/list, but custody requires explicit approval. No protected source credentials configured remotely.

## Cadence, retention, notifications and actual pricing

Propose Mon/Thu **07:17PKT** /02:17UTC,30min timeout/nonoverlap, maximum4-day recovery-point objective. Founder must accept potential4-day data loss. Cron can delay/drop; no exact-timeSLA. Retain all points initially; no pruning/lifecycle deletion. Monthly review and stop before8GB cap. Later minimum4weekly/3monthly policy and deletion require separate approval. Preserve historical points always in this scope.

Independent Healthchecks cron,2hgrace; outbound empty-body start/fail/success. Test actual delivered failure AND deliberately missed-run alerts against synthetic check before activation. Dependency-injected sequencing is **not delivered notification evidence**. No public inbound backup trigger. Monitor/account/recipient unconfigured; GitHub alerts supplemental.

| Component | Official allowance / estimate | Current decision |
|---|---|---|
| GitHub Free private Actions |$12included compute/month; Linux$0.006/min. Nine20min runs=$1.08equivalent, estimated runtime |$0incremental conditional on unused allowance; balance/spending controls unverified; no backup artifacts/cache |
| R2 Standard |10GB-month,1MClassA/10MClassB free account-wide. Excess storage$0.015/GB-month, A$4.50/M,B$0.36/M; egressfree |Existing0.531GB+9x0.327GB ~=3.47GB firstmonth plusDB/envelopes; no indefinite-free claim |
| Supabase Free |5GBuncached+5GBcached egress,1GBStorage,500MBDB; no autoDB backup entitlement |9full file exports~=2.94GBuncached/month beforeDB/customer usage; remaining budget must be checked |
| Healthchecks Hobbyist |$0,20checks,100logentries/check |Unconfigured |
| Supabase Pro optional |From$25/month firstMicrocovered; secondactiveMicro inupgradedorg~+$10/month |No upgrade; dailyDBbackups excludeStorage |

Daily files alone~=9.79GB/month, above5GBuncachedfree; do not call daily full export free. More frequent commercial recovery may justify Pro, a separate billing decision. Initial $0incremental is conditional, not quoted guaranteed cost.

Sources checked19November2026: [GitHub](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [cron limits](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule), [private environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments), [R2](https://developers.cloudflare.com/r2/pricing/), [Supabase](https://supabase.com/pricing), [backup exclusions](https://supabase.com/docs/guides/platform/backups), [Healthchecks](https://healthchecks.io/pricing/), [temporary roleAPI](https://supabase.com/docs/reference/api/v1-create-login-role).

## ONE conditional activation request — NOT authorized

1. **First gate:** specifically approve staging xhmjsqpegnmexqasjuvr NOLOGIN/NOINHERIT/nonprivileged disposable role, attempt GRANT supabase_read_only_user WITH INHERIT FALSE,SET TRUE, ROLLBACK; verify no role/grant/session. If unavailable/drifted STOP; no broader alternative authorized. Then provision only a proven expiring staging exporter and test reads, denied writes/grant changes, expiry, interrupted/failed cleanup and hosted path; remove disposable access.
2. After explicit source review/merge approval, create founder-only private operationsrepo, readonly pinned workflow/no hostinghook/noPR triggers/manualflags; verify Actions quota/zero-spend controls. No production schedule yet.
3. Only after proven staging gates, authorize production fixed exporter: NOINHERIT,noownership/admin/write/schema/database-create, SET only managedreadonlyrole, maximum30-day password expiry/rotation. No primarypassword/appAuth/RLS/existingrole changes. If provider cannot provision this safely STOP.
4. Approve protected existing Storage read/list credential custody acknowledging write capability; bucket-only R2 token renewal maximum30days. No managementPAT or secrets inchat/Git/browsercode/diagnosticartifacts. Preserve old keys/objects.
5. Founder completes new offline recipient/trusted signer custody, encrypted USB privatepackets/passphrase separate. Configure independentHealthchecks destination and authorize real synthetic failure/missed-run test notifications.
6. StartDocker; synthetic staging sealed export/R2 independentdownload/offline localrestore with newcustody. CheckDB/Auth/filehashes/tenantdenials/privateaccess/externalservicesdisabled and actualalerts. No productiondata restoredinto hostedstaging.
7. Fresh productionreadonly capture of current27migration schema/files, newencryptedprefix/readback/authenticatedhashes; restoreonlyfreshlocaltarget. Checkconsistency and access/sessioncleanup. No productionrestore/migrationhistorychange/externalservicesactivation.
8. **Only after every gate passes**, activate Mon/Thucron,4dayRPO/2hgrace/8GBcap/retainall/no deletion. Verifyfirstscheduledrunindependentreadback/recovery. Monthlycredential/usage/alertreview, quarterlydisposablerestore and beforemajorchanges. No paidupgrade/overagefallback; stopbeforeinsufficientallowance.

Stop on unknown/widerprivileges, secrets, inconsistentcapture, encryption/readback/restore/alertfailure or budgetexhaustion. Disableflags/schedule,canceljobs,revokeonlynewexporter/token and verify sessions; preserve historicalbackups/keys. Never restoreproduction/dropdata/weakenRLS as automaticrollback. Application deployments/holds remain untouched.

## Remaining launch requirements

P0: fresh current-schema recovery, proven automated captures/alerts, dedicated productionoperator/MFA and approved safeAdminacceptance. iPhoneQuickLook unverified; ARsize separate/deferred. Brand/domain/verifiedowneremail, commercialhostingeligibility/capacity, actualpackages/manualpayment/onboarding and incidentownership remain founder decisions. No new application feature or PR47 redeployment required.
