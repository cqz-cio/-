$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"
$loadEnv = Join-Path $PSScriptRoot "load-env.ps1"

. $loadEnv

$env:PORT = "3001"
$env:NODE_OPTIONS = (($env:NODE_OPTIONS, "--use-system-ca") | Where-Object { $_ }) -join " "
Push-Location $backend
node --use-system-ca ./node_modules/@nestjs/cli/bin/nest.js start --watch
Pop-Location
