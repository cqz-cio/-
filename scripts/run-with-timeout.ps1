param(
  [Parameter(Mandatory = $true)]
  [string]$FilePath,

  [string]$Arguments = "",

  [string]$WorkingDirectory = ".",

  [int]$TimeoutSeconds = 30
)

$ErrorActionPreference = "Stop"

$psi = [System.Diagnostics.ProcessStartInfo]::new()
$psi.FileName = $FilePath
$psi.Arguments = $Arguments
$psi.WorkingDirectory = (Resolve-Path $WorkingDirectory).Path
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $true
$psi.RedirectStandardOutput = $true
$psi.RedirectStandardError = $true

$process = [System.Diagnostics.Process]::new()
$process.StartInfo = $psi
[void]$process.Start()

if (-not $process.WaitForExit($TimeoutSeconds * 1000)) {
  try {
    $process.Kill($true)
  } catch {
    $process.Kill()
  }
  throw "Command timed out after $TimeoutSeconds seconds: $FilePath $Arguments"
}

$stdout = $process.StandardOutput.ReadToEnd()
$stderr = $process.StandardError.ReadToEnd()

if ($stdout) {
  Write-Host $stdout
}

if ($stderr) {
  Write-Host $stderr
}

if ($process.ExitCode -ne 0) {
  throw "Command failed with exit code $($process.ExitCode): $FilePath $Arguments"
}
