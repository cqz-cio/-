$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot

Push-Location $root
pnpm -r --parallel --filter email-saas-backend --filter email-saas-frontend run dev
Pop-Location
