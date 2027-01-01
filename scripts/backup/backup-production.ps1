<#
Takes one encrypted backup of the production database, sign-in accounts and uploaded files, then checks it opens.
It only reads from production. Secrets are typed hidden, kept in this window only, and cleared at the end.
Nobody else can open the backup without the key file. Losing the key makes the backup useless.
#>
param(
  [string]$BackupFolder = 'D:\daavaro-backups\production',
  [string]$KeyFile = (Join-Path $env:USERPROFILE 'daavaro-backup-key\recovery.key')
)
$ErrorActionPreference = 'Stop'
$project = 'abgyyzuhsupcsvroxpfs'
$repository = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$cli = Join-Path $PSScriptRoot 'cli.mjs'
foreach ($place in $BackupFolder, $KeyFile) {
  $full = [IO.Path]::GetFullPath($place)
  if (($full + '\').StartsWith($repository + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Keep the backup and its key outside the project folder.' }
}
$tools = 'C:\Program Files\PostgreSQL\17\bin'
foreach ($tool in 'pg_dump', 'pg_restore', 'psql') {
  if (-not (Test-Path "$tools\$tool.exe")) { throw "PostgreSQL 17 is needed: $tools\$tool.exe was not found." }
}

function Read-Secret([string]$Label) {
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR((Read-Host $Label -AsSecureString))
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}

if (-not (Test-Path $KeyFile)) {
  if (Test-Path (Join-Path $BackupFolder 'LATEST')) { throw "Backups exist but their key was not found at $KeyFile. Put the key back; do not make a new one." }
  node $cli keygen $KeyFile
  if ($LASTEXITCODE -ne 0) { throw 'The key could not be created.' }
  icacls (Split-Path $KeyFile) /inheritance:r /grant:r "${env:USERNAME}:(OI)(CI)F" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'The key folder could not be made private.' }
}

$settings = @{
  ZAQOOTA_SOURCE_PROJECT_REF = $project
  ZAQOOTA_SOURCE_URL = "https://$project.supabase.co"
  ZAQOOTA_BACKUP_KEY_FILE = $KeyFile
  ZAQOOTA_PG_DUMP = "$tools\pg_dump.exe"
  ZAQOOTA_PG_RESTORE = "$tools\pg_restore.exe"
  ZAQOOTA_PSQL = "$tools\psql.exe"
  PGHOST = (Read-Host 'Session pooler host (ends with .pooler.supabase.com)').Trim()
  PGPORT = '5432'
  PGDATABASE = 'postgres'
  PGUSER = "postgres.$project"
  PGSSLMODE = 'require'
}
try {
  foreach ($name in $settings.Keys) { Set-Item "env:$name" $settings[$name] }
  $env:PGPASSWORD = Read-Secret 'Database password (hidden)'
  $env:ZAQOOTA_BACKUP_SERVICE_KEY = (Read-Secret 'Supabase secret key (hidden)').Trim()
  Write-Host 'Backing up. This downloads about 330 MB the first time; leave this window open.'
  node $cli capture-verified $BackupFolder
  if ($LASTEXITCODE -ne 0) { throw 'The backup failed. Nothing on production was changed.' }
  Write-Host "Backup finished and checked: $BackupFolder"
  Write-Host "Now copy the key to your password manager or a USB stick, away from the backup: $KeyFile"
} finally {
  foreach ($name in @($settings.Keys) + 'PGPASSWORD', 'ZAQOOTA_BACKUP_SERVICE_KEY') { Remove-Item "env:$name" -ErrorAction SilentlyContinue }
}
