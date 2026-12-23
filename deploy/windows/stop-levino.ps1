# توقف سرویس LEVINO
$ErrorActionPreference = "SilentlyContinue"
$root = Split-Path $PSScriptRoot -Parent
$serviceExe = Join-Path $root "LevinoService.exe"

if (Test-Path $serviceExe) {
  & $serviceExe stop
  Write-Host "سرویس LevinoService متوقف شد" -ForegroundColor Green
} else {
  Stop-ScheduledTask -TaskName "LEVINO-Start" -ErrorAction SilentlyContinue
  Get-Process node -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -match "next start"
  } | Stop-Process -Force
  Write-Host "فرآیند LEVINO متوقف شد" -ForegroundColor Green
}
