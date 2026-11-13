# Selective legacy GLB protection — not executed

Two public legacy GLBs remain downloadable. `legacy-glbs.json` pins their paths, byte lengths and SHA-256 hashes. Read-only verification on 2026-11-12 matched both files (5,383,984 bytes total). Local backup copies and a disposable file-copy restore matched those hashes. This is not a full database/Storage recovery test.

Run `node scripts/prelaunch/legacy-models.mjs` for download/hash verification only. It performs no writes and does not recheck database references.

## Approval gate

Do not run apply without separate explicit approval to remove these two public objects. Before approval, inventory older clients and external links. The earlier database check found no current model/poster references; this cannot rule out external consumers. Preserve the local originals and establish an off-site backup first.

After approval, provide server-only `ZAQOOTA_BACKUP_SERVICE_KEY`, a recorded approval reference in `ZAQOOTA_LEGACY_CHANGE_APPROVAL`, and a NEW private journal path in `ZAQOOTA_LEGACY_JOURNAL`. Never place credentials or journals in Git or browser variables. The explicit `--apply` operation rechecks database references, requires the existing models bucket to be private, copies both objects to private quarantine and verifies their hashes before requesting selective deletion of the two public sources. It changes no bucket policies, model approvals or active menu records. Concurrent reference changes require a coordinated maintenance window.

Keep the journal on partial failure; inspect before retrying. A successful API response is not proof of immediate cache revocation: verify both anonymous URLs and existing customer menus afterward. Previously downloaded bytes cannot be recalled. Quarantine paths are archival and are not activated as dish models.

## Rollback

Restoring public access requires separate approval. Retrieve each verified private copy, verify its pinned hash, restore only its original bucket/path, then check anonymous access and affected clients. Never make the entire models bucket public. The prepared tool intentionally has no automatic public rollback.
