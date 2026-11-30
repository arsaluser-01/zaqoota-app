param(
  [string]$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
)

$ErrorActionPreference = 'Stop'

$projectPath = (Resolve-Path $ProjectRoot).Path
$packagePath = Join-Path $projectPath 'package.json'
if (-not (Test-Path $packagePath)) {
  throw "Not a project root (package.json missing): $projectPath"
}

$package = Get-Content $packagePath -Raw | ConvertFrom-Json
$nodeCommand = Get-Command node.exe -ErrorAction Stop
$nodeVersionText = (& $nodeCommand.Source --version).Trim().TrimStart('v')
$nodeVersion = [version]$nodeVersionText
$nodeMinimumMatch = [regex]::Match([string]$package.engines.node, '>=\s*(\d+\.\d+\.\d+)')
if ($nodeMinimumMatch.Success -and $nodeVersion -lt [version]$nodeMinimumMatch.Groups[1].Value) {
  throw "Node.js $nodeVersionText is below the project requirement $($package.engines.node)."
}

$vitestPath = Join-Path $projectPath 'node_modules\vitest\vitest.mjs'
$typescriptPath = Join-Path $projectPath 'node_modules\typescript\bin\tsc'
if (-not (Test-Path $vitestPath)) { throw "Vitest is not installed at $vitestPath" }
if (-not (Test-Path $typescriptPath)) { throw "TypeScript is not installed at $typescriptPath" }

$npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
$lockName = @('bun.lock', 'bun.lockb', 'pnpm-lock.yaml', 'package-lock.json', 'yarn.lock') |
  Where-Object { Test-Path (Join-Path $projectPath $_) } | Select-Object -First 1
$packageManagerLabel = if ($package.packageManager) { $package.packageManager } else { 'unspecified' }
$lockLabel = if ($lockName) { $lockName } else { 'none found' }
$npmLabel = if ($npmCommand) { $npmCommand.Source } else { 'not installed or not on PATH; use the project-declared manager or local Node entry points' }

Write-Output "Project root: $projectPath"
Write-Output "Node.js: $($nodeCommand.Source) ($nodeVersionText)"
Write-Output "Package manager: $packageManagerLabel"
Write-Output "Lockfile: $lockLabel"
Write-Output "npm.cmd: $npmLabel"
Write-Output "Vitest: $vitestPath"
Write-Output "TypeScript: $typescriptPath"
Write-Output "Focused test command: node `"$vitestPath`" run <test-path>"
Write-Output "TypeScript command: node `"$typescriptPath`" --noEmit"
