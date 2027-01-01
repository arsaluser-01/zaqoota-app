<#
Applies the waiting database updates to production as one change: all of them, or none.
Without -Apply it is a trial: it does the same work on production and then undoes it.
The password is typed hidden, kept in this window only, and cleared at the end.
#>
param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$project = 'abgyyzuhsupcsvroxpfs'
$psql = 'C:\Program Files\PostgreSQL\17\bin\psql.exe'
if (-not (Test-Path $psql)) { throw "PostgreSQL 17 is needed: $psql was not found." }
if (-not (Test-Path (Join-Path $PSScriptRoot 'node_modules\@electric-sql\pglite'))) { throw 'First run: npm ci --ignore-scripts --prefix scripts/admin/cart-session-qa' }
$settings = @{
  ZAQOOTA_SOURCE_PROJECT_REF = $project
  ZAQOOTA_PSQL = $psql
  PGHOST = (Read-Host 'Session pooler host (ends with .pooler.supabase.com)').Trim()
  PGPORT = '5432'
  PGDATABASE = 'postgres'
  PGUSER = "postgres.$project"
  PGSSLMODE = 'require'
}
$options = @()
if ($Apply) {
  if ((Read-Host 'This changes the live database and there is no backup. Type APPLY to continue') -cne 'APPLY') { throw 'Stopped. Nothing was changed.' }
  $options = @('--apply')
}
try {
  foreach ($name in $settings.Keys) { Set-Item "env:$name" $settings[$name] }
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR((Read-Host 'Database password (hidden)' -AsSecureString))
  try { $env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
  node (Join-Path $PSScriptRoot 'release-updates.mjs') @options
  if ($LASTEXITCODE -ne 0) { throw 'Stopped before finishing. Read the message above.' }
} finally {
  foreach ($name in @($settings.Keys) + 'PGPASSWORD') { Remove-Item "env:$name" -ErrorAction SilentlyContinue }
}
