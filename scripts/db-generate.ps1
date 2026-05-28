$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"
$runner = Join-Path $PSScriptRoot "run-with-timeout.ps1"

Write-Host "Generating Prisma Client with a 60 second timeout..."
powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
  -FilePath "cmd.exe" `
  -Arguments "/c npx prisma generate" `
  -WorkingDirectory $backend `
  -TimeoutSeconds 60

if ($LASTEXITCODE -ne 0) {
  throw "Prisma generate failed with exit code $LASTEXITCODE."
}

Write-Host "Prisma Client generation complete."
