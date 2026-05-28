$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $root "frontend"
$node = (Get-Command node).Source
$staticServer = Join-Path $root "scripts\frontend-static-server.mjs"
$dist = Join-Path $frontend "dist"
$port = 5174
$url = "http://127.0.0.1:$port"

Push-Location $frontend
try {
  if (-not (Test-Path (Join-Path $dist "index.html"))) {
    throw "Frontend dist not found. Run npm run build in frontend before startup check."
  }

  $psi = [System.Diagnostics.ProcessStartInfo]::new()
  $psi.FileName = $node
  $psi.Arguments = "`"$staticServer`" `"$dist`" $port"
  $psi.WorkingDirectory = $frontend
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true

  $process = [System.Diagnostics.Process]::new()
  $process.StartInfo = $psi
  [void]$process.Start()

  $deadline = (Get-Date).AddSeconds(15)
  $lastError = $null
  $passed = $false

  while ((Get-Date) -lt $deadline) {
    if ($process.HasExited) {
      $stderr = $process.StandardError.ReadToEnd()
      throw "Frontend static server exited early. $stderr"
    }

    try {
      $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2
      if ($response.StatusCode -eq 200) {
        Write-Host "Frontend startup check passed: $url"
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

  $stdout = ""
  $stderr = ""
  if ($process -and $process.HasExited) {
    $stdout = $process.StandardOutput.ReadToEnd()
    $stderr = $process.StandardError.ReadToEnd()
  }
  throw "Frontend startup check timed out after 15 seconds. Last error: $lastError`nstdout: $stdout`nstderr: $stderr"
} finally {
  if ($process -and -not $process.HasExited) {
    $process.Kill()
    $process.WaitForExit(3000) | Out-Null
  }
  Pop-Location
}
