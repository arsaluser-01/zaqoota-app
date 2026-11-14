# Access guide

Founder owns GitHub, Supabase, hosting, R2 and recovery custody. Obtain approved connector/account access or use protected local storage. Never paste/commit passwords, tokens, connection strings with secrets, MFA material, dumps or private recovery keys.

| Service | Permission and verification |
|---|---|
| GitHub arsaluser-01/zaqoota-app | Read for inspection, branch/draft PR for authorized work, exact approval for merge; verify head/base/diff/CI, no force/auto-merge |
| Production Supabase abgyyzuhsupcsvroxpfs | Read-only catalog/history first; exact release/backup mutation approval; no CLI write-capable default, reset/repair or incidental fixtures |
| Staging xhmjsqpegnmexqasjuvr | Approved synthetic tests only; validate project before writes and clean up temporary resources |
| Vercel/Cloudflare | Read settings/serving versions; explicit manual deployment approval; keep holds, manual/API paths bypass them |
| R2 | Bucket/prefix-scoped access; read-only preflight, new immutable writes only under backup approval; no delete/sync/purge; temporary token expires November20 and renewal needs approval |
| Recovery key | Windows-user-protected operational copy; independent encrypted USB plus separate password-manager passphrase; no decryption key in CI/R2/chat |
| Operator Auth/MFA | Founder enters password/authenticator privately; separately approved registry bootstrap; identity alone grants no Admin access; never record seed/code |

Reviewed backup method: [access gate](../prelaunch/final-backup-access-gate-20261114.md). Past one-session approval does not authorize another export or recurring job. [Recovery evidence](evidence/2026-11-14-recovery.json) records limits. Record issuance/expiry/helper OIDs/backends, terminate own sessions, revoke, verify OID-wide cleanup and credential rejection. Do not claim exhaustive earlier backend history.

For release: present one scope naming project/commit, five SQL files, three function bundles/settings, both host promotions, bounded test traffic and recovery. After approval, routine actions/tests and minor reversible in-scope fixes continue. Ask only for new scope/access/cost/configuration, new data/security risk, unsafe recovery or a major gate needing a different plan.

Never infer permission for production restore, agreement/payment/suspension changes, private-asset publication/deletion, operator creation, backup activation, Auth/DNS/SMTP/billing change or re-enabling hosting automation.
