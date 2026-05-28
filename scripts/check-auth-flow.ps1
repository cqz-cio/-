$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"
$runner = Join-Path $PSScriptRoot "run-with-timeout.ps1"

powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
  -FilePath "cmd.exe" `
  -Arguments "/c npm test -- --runInBand auth.controller.spec.ts" `
  -WorkingDirectory $backend `
  -TimeoutSeconds 60

if ($LASTEXITCODE -ne 0) {
  throw "Auth flow check failed with exit code $LASTEXITCODE."
}

Write-Host "Auth flow check passed via Nest in-memory e2e test."
