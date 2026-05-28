param(
  [string]$EnvFile = (Join-Path (Split-Path -Parent $PSScriptRoot) ".env"),
  [switch]$Override
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $EnvFile)) {
  return
}

Get-Content -Path $EnvFile | ForEach-Object {
  $line = $_.Trim()
  if (-not $line -or $line.StartsWith("#")) {
    return
  }

  $equalsIndex = $line.IndexOf("=")
  if ($equalsIndex -le 0) {
    return
  }

  $key = $line.Substring(0, $equalsIndex).Trim()
  $value = $line.Substring($equalsIndex + 1).Trim()

  if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
    $value = $value.Substring(1, $value.Length - 2)
  }

  if ($Override -or -not [Environment]::GetEnvironmentVariable($key, "Process")) {
    [Environment]::SetEnvironmentVariable($key, $value, "Process")
  }
}
