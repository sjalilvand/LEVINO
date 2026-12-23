# حذف کامل استقرار LEVINO از سرور (دیتابیس باقی می‌ماند)
$ErrorActionPreference = "SilentlyContinue"

$root = Split-Path $PSScriptRoot -Parent
$InstallDir = $root

Write-Host "==> توقف و حذف سرویس ..." -ForegroundColor Cyan
$serviceExe = Join-Path $InstallDir "LevinoService.exe"
if (Test-Path $serviceExe) { & $serviceExe stop; & $serviceExe uninstall }
sc.exe delete LevinoService
Unregister-ScheduledTask -TaskName "LEVINO-Start" -Confirm:$false

Write-Host "==> حذف قانون فایروال ..." -ForegroundColor Cyan
Remove-NetFirewallRule -DisplayName "LEVINO-8040" -ErrorAction SilentlyContinue

Write-Host "پوشه $InstallDir حذف نشده است؛ برای حذف کامل دستی اقدام کنید." -ForegroundColor Yellow
Write-Host "دیتابیس در $InstallDir\data\levino.db حفظ شد." -ForegroundColor Yellow
