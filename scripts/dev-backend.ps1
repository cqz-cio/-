$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"
$loadEnv = Join-Path $PSScriptRoot "load-env.ps1"

. $loadEnv

if (-not (Test-Path (Join-Path $backend "node_modules"))) {
  Write-Host "Installing backend dependencies..."
  Push-Location $backend
  npm install
  Pop-Location
}

Write-Host "Starting backend API at http://localhost:3000/api/health"
$env:NODE_OPTIONS = (($env:NODE_OPTIONS, "--use-system-ca") | Where-Object { $_ }) -join " "
Push-Location $backend
node --use-system-ca ./node_modules/@nestjs/cli/bin/nest.js start --watch
Pop-Location
