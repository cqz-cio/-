$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$runner = Join-Path $PSScriptRoot "run-with-timeout.ps1"
$checkServices = Join-Path $PSScriptRoot "check-services.ps1"

Write-Host "Starting local PostgreSQL and Redis..."
powershell -NoProfile -ExecutionPolicy Bypass -File $runner `
  -FilePath "cmd.exe" `
  -Arguments "/c docker compose -p email-saas up -d postgres redis" `
  -WorkingDirectory $root `
  -TimeoutSeconds 120
if ($LASTEXITCODE -ne 0) {
  throw "Failed to start local services. Is Docker Desktop running?"
}

Write-Host "Waiting for local services to become ready..."
$deadline = (Get-Date).AddSeconds(60)
$lastError = $null

while ((Get-Date) -lt $deadline) {
  try {
    powershell -NoProfile -ExecutionPolicy Bypass -File $checkServices
    if ($LASTEXITCODE -ne 0) {
      throw "Local service health check failed."
    }
    Write-Host "Local services started."
    return
  } catch {
    $lastError = $_.Exception.Message
    Start-Sleep -Seconds 2
  }
}

throw "Local services did not become ready within 60 seconds. Last error: $lastError"
