$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $root "frontend"

if (-not (Test-Path (Join-Path $frontend "node_modules"))) {
  Write-Host "Installing frontend dependencies..."
  Push-Location $frontend
  npm install
  Pop-Location
}

Write-Host "Starting frontend at http://localhost:5173"
Push-Location $frontend
npm run dev -- --host 127.0.0.1
Pop-Location
