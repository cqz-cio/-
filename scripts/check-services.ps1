$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$runner = Join-Path $PSScriptRoot "run-with-timeout.ps1"

Write-Host "Checking PostgreSQL..."
powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
  -FilePath "cmd.exe" `
  -Arguments "/c docker compose -p email-saas exec -T postgres pg_isready -U postgres -d mail_saas" `
  -WorkingDirectory $root `
  -TimeoutSeconds 15
if ($LASTEXITCODE -ne 0) {
  throw "PostgreSQL health check failed."
}

Write-Host "Checking Redis..."
powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
  -FilePath "cmd.exe" `
  -Arguments "/c docker compose -p email-saas exec -T redis redis-cli ping" `
  -WorkingDirectory $root `
  -TimeoutSeconds 15
if ($LASTEXITCODE -ne 0) {
  throw "Redis health check failed."
}

Write-Host "Local PostgreSQL and Redis services are ready."
