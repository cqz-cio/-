$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot

Write-Host "Verifying backend..."
Push-Location (Join-Path $root "backend")
npm test -- --runInBand health.controller.spec.ts
npm run build
npx prisma format
Pop-Location

Write-Host "Verifying frontend..."
Push-Location (Join-Path $root "frontend")
npm run build
Pop-Location

Write-Host "Verification complete."
