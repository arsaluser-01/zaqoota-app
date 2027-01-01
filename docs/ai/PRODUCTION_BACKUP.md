# Taking a production backup by hand

Not taken before the release, by founder decision. Use it from the first real restaurant on.

Needs founder approval each time. It only reads from production. Never paste the password, the keys or a backup into chat or Git.

**What it saves:** the app's tables and rules, sign-in accounts, the update history, and every uploaded file, including the old public `menu-assets` area. On 1 January 2027 that was a 15 MB database and 52 files (326 MB). The first backup downloads everything; later ones only download changed files. The free plan allows 5 GB of downloads a month.

**What it does not save:** Supabase settings (sign-in addresses, email, server secrets). Keep those written down separately.

## Before you start

1. Choose a quiet time. Nobody should edit menus or upload photos while it runs; if files change, the tool stops and you start again.
2. In Supabase, open the `zaqoota-storage` project, choose **Connect**, then **Session pooler**, and copy only the host (it ends with `.pooler.supabase.com`).
3. Have the database password ready. If you do not know it, stop and ask; do not reset it without checking what else uses it.
4. Under **Settings > API Keys**, create a secret key named `backup`. Delete it after the release.

## Run it

From the project folder, in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\backup\backup-production.ps1
```

It asks for the host, the password and the secret key. The last two stay hidden. When it finishes it prints a summary with `opened_and_checked: true`. Anything else is not a backup.

## Afterwards

1. The first run creates a key at `%USERPROFILE%\daavaro-backup-key\recovery.key`. Copy it to a password manager or USB stick. **Without it no backup can be opened.** Never make a new one while old backups matter.
2. Copy the folder `D:\daavaro-backups` to another place, such as an external drive or private cloud storage. It is encrypted. Never store the key next to it.
3. Compare the summary with Supabase: number of files and of updates.

"Opened and checked" proves that every file and both database archives can be read. It does not prove that a whole working project can be rebuilt; that needs a trial restore, which has not been done.
