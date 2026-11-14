# Operations and onboarding gates

Checklist, not permission. The [single complete approval](RELEASE_APPROVAL.md) defines the technical window.

1. Freeze main93db1a96f19299166d65208a110f16e446d99558; verify CI, hashes, hosts/holds and backup suitability. Protect pre-change definitions; never log secret values.
2. Record every SQL hash/actual hosted version, function version/bundle and frontend source/artifact/provider ID. Preserve all22 historical records. Five SQL transactions in order; verify every existing restaurant retains legacy menu/AR access.
3. Configure only the named server values, deploy traffic, verify production ingress, deploy both compatible frontends, then strict model/gallery. Keep holds and backup scheduling inactive.
4. Verify both menus/prices/photos/QR/deep-link refresh; owner sign-in/own access and foreign denial; scoped analytics/replay, private media/expiry recovery and ordinary-owner Admin denial. Bounded normal test traffic only; no financial or content writes.
5. Stop for tenant leakage, exposed secrets, wrong backend, lost legacy access, failed SQL/grants or incompatible fallback. Old frontend alone is unsafe after strict media. No destructive down migration or production restore.

## Founder and first restaurant

- Test final-host Android placement/scale, exit/relaunch and permission-denial recovery; physical iPhone Quick Look before claiming verified support. Old prelaunch success is user-reported only.
- Separately approve a named production operator; founder verifies email and enrolls MFA privately. Registry plus AAL2 required. SQL creates no operator automatically.
- Review each package/versioned price/start/expiry/custom limits and separate setup/model/photography charges. Receipt entry is not verification; authorized operator verifies explicitly. No automatic paid assignment/suspension.
- Approve restaurant content/prices, QR and owner-update workflow. New restaurants need deliberate entitlement; legacy access stays until assignment.
- Cloudflare owner-confirmation callback and dependable email remain commercial gates. Vercel is currently Hobby, restricted to [non-commercial personal use](https://vercel.com/docs/plans/hobby); do not use it as a paying-restaurant fallback without a commercially eligible arrangement. No plan purchase or host removal here. Domain/brand/SMTP deferred; no implicit Auth/DNS change.

## Separate backup activation

- Preserve the verified R2 snapshot and independent encrypted USB key export, with passphrase separately in the password manager. No key on R2/CI/chat.
- Approve private/scheduled runner, protected renewable database/Storage credentials and least-privilege bucket/prefix access. No public trigger; no recovery decryption key on runner.
- Review 300-second read-only credential lifecycle, every helper/session cleanup, independent failure AND missed-run alerts, schedule, retention/budget and restore cadence. Test alerts with synthetic data first.
- Existing R2 token expires November20; renewal and activation need approval. No historical deletion or scheduling activation in this sprint.

This preparation adds no recurring service. Staging consumes existing quotas. No purchase/upgrade occurred; account-specific commercial eligibility and future email/runner choices require review before activation.
