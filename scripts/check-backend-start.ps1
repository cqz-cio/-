$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root "backend"
$logs = Join-Path $root "logs"
$port = 3101
$healthUrl = "http://127.0.0.1:$port/api/health"
$stdoutLog = Join-Path $logs "check-backend-start.out.log"
$stderrLog = Join-Path $logs "check-backend-start.err.log"
$loadEnv = Join-Path $PSScriptRoot "load-env.ps1"

New-Item -ItemType Directory -Force -Path $logs | Out-Null
. $loadEnv

Push-Location $backend
try {
  npm run build
  if ($LASTEXITCODE -ne 0) {
    throw "Backend build failed with exit code $LASTEXITCODE"
  }

  $existingNodeOptions = [Environment]::GetEnvironmentVariable("NODE_OPTIONS", "Process")
  $nodeOptions = (($existingNodeOptions, "--use-system-ca") | Where-Object { $_ }) -join " "
  $psi = [System.Diagnostics.ProcessStartInfo]::new()
  $psi.FileName = "cmd.exe"
  $psi.Arguments = "/c set PORT=$port&& set NODE_OPTIONS=$nodeOptions&& node dist/main.js > `"$stdoutLog`" 2> `"$stderrLog`""
  $psi.WorkingDirectory = $backend
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $false
  $psi.RedirectStandardError = $false
  $process = [System.Diagnostics.Process]::new()
  $process.StartInfo = $psi
  [void]$process.Start()

  $deadline = (Get-Date).AddSeconds(15)
  $lastError = $null
  $passed = $false

  while ((Get-Date) -lt $deadline) {
    if ($process.HasExited) {
      throw "Backend process exited early."
    }

    try {
      $response = Invoke-WebRequest -UseBasicParsing -Uri $healthUrl -TimeoutSec 2
      if ($response.StatusCode -eq 200 -and $response.Content -like '*email-saas-api*') {
        Write-Host "Backend startup check passed: $healthUrl"
        $passed = $true
        break
      }
    } catch {
      $lastError = $_.Exception.Message
      Start-Sleep -Milliseconds 500
    }
  }

  if ($passed) {
    return
  }

  throw "Backend startup check timed out after 15 seconds. Last error: $lastError"
} finally {
  if ($process -and -not $process.HasExited) {
    $process.Kill()
    $process.WaitForExit(3000) | Out-Null
  }
  Pop-Location
}
