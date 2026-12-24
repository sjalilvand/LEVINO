# =====================================================================
# LEVINO — به‌روزرسانی نسخه مستقر روی سرور
# =====================================================================
# استفاده:
#   .\update-levino.ps1 -Port 8040 -SiteBaseUrl "http://130.185.73.157:8040"
# فقط برنامه و Build جایگزین می‌شود؛ داده‌های دیتابیس در C:\levino\data حفظ می‌شود.
param(
  [int]$Port = 8040,
  [string]$InstallDir = "C:\levino",
  [string]$SourceDir = "",
  [string]$SiteBaseUrl = "http://130.185.73.157:8040"
)
$ErrorActionPreference = "Stop"

# ارتقای خودکار در صورت نبود دسترسی Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Write-Host "ارتقای خودکار به دسترسی Administrator (پنجره UAC را تأیید کنید) ..." -ForegroundColor Yellow
  $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", '-Port', "$Port", '-InstallDir', "`"$InstallDir`"")
  if ($SiteBaseUrl) { $argList += @('-SiteBaseUrl', "`"$SiteBaseUrl`"") }
  if ($SourceDir)   { $argList += @('-SourceDir', "`"$SourceDir`"") }
  Start-Process powershell.exe -Verb RunAs -ArgumentList ($argList -join ' ')
  exit 0
}

if (-not $SourceDir) { $SourceDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path }

Write-Host ""
Write-Host "==> به‌روزرسانی LEVINO از نسخه منبع: $SourceDir" -ForegroundColor Cyan
Write-Host "    (توقف کامل سرویس، جایگزینی فایل‌ها، Build و شروع مجدد — دیتابیس حفظ می‌شود)" -ForegroundColor DarkGray

& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "deploy-levino.ps1") -Port $Port -InstallDir $InstallDir -SourceDir $SourceDir -SiteBaseUrl $SiteBaseUrl

if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host "به‌روزرسانی ناموفق بود! پیام خطای بالا را بررسی کنید." -ForegroundColor Red
  Write-Host "نکته ۱: سرویس قبلی ممکن است متوقف شده باشد؛ پس از رفع مشکل همین دستور را دوباره اجرا کنید." -ForegroundColor Yellow
  Write-Host "نکته ۲: اگر خطای «file locked / Access denied» دیدید، سرور را یک‌بار Restart و دستور را تکرار کنید." -ForegroundColor Yellow
  Write-Host "داده‌های دیتابیس در $InstallDir\data محفوظ است." -ForegroundColor Yellow
  exit 1
}

Write-Host ""
Write-Host "به‌روزرسانی کامل شد." -ForegroundColor Green
