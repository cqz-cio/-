$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"
$runner = Join-Path $PSScriptRoot "run-with-timeout.ps1"
$loadEnv = Join-Path $PSScriptRoot "load-env.ps1"

. $loadEnv

if (-not $env:DATABASE_URL) {
  Write-Host "DATABASE_URL is not set. Example:"
  Write-Host "postgresql://postgres:postgres@localhost:5432/mail_saas"
  throw "Set DATABASE_URL before running database migrations."
}

Write-Host "Running Prisma migration with a 120 second timeout..."
powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
  -FilePath "cmd.exe" `
  -Arguments "/c npm run prisma:migrate" `
  -WorkingDirectory $backend `
  -TimeoutSeconds 120

if ($LASTEXITCODE -ne 0) {
  throw "Prisma migration failed with exit code $LASTEXITCODE."
}

Write-Host "Database migration complete."
