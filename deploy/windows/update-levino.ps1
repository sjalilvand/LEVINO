# به‌روزرسانی LEVINO — کپی نسخه جدید، Build و راه‌اندازی مجدد سرویس
# داده‌های دیتابیس در C:\levino\data حفظ می‌شود.
param(
  [int]$Port = 8040,
  [string]$InstallDir = "C:\levino",
  [string]$SourceDir = ""
)
$ErrorActionPreference = "Stop"
if (-not $SourceDir) { $SourceDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path }

Write-Host "==> توقف سرویس ..." -ForegroundColor Cyan
& (Join-Path $PSScriptRoot "stop-levino.ps1")

Write-Host "==> استقرار نسخه جدید ..." -ForegroundColor Cyan
& powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "deploy-levino.ps1") -Port $Port -InstallDir $InstallDir -SourceDir $SourceDir

Write-Host "به‌روزرسانی کامل شد." -ForegroundColor Green
