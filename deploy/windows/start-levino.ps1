# شروع LEVINO — توسط سرویس WinSW یا Task Scheduler استفاده می‌شود
param([int]$Port = 8040)
$ErrorActionPreference = "Stop"

$serviceExe = Join-Path (Split-Path $PSScriptRoot -Parent) "LevinoService.exe"
$target = Join-Path (Split-Path $PSScriptRoot -Parent) "current"

if (Test-Path $serviceExe) {
  & $serviceExe start
  Write-Host "سرویس LevinoService شروع شد (پورت $Port)" -ForegroundColor Green
} else {
  # اجرای مستقیم در کنسول (برای عیب‌یابی)
  Write-Host "اجرای مستقیم Next.js روی پورت $Port (Ctrl+C برای توقف) ..." -ForegroundColor Yellow
  Push-Location $target
  $env:NODE_ENV = "production"
  $env:PORT = "$Port"
  & node node_modules\next\dist\bin\next start -H 0.0.0.0 -p $Port
  Pop-Location
}
