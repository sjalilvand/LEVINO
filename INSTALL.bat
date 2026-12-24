@echo off
setlocal
chcp 65001 >nul
title LEVINO - نصب از صفر تا صد

REM =====================================================
REM  LEVINO - نصب کامل روی Windows Server 2025 (بدون Docker)
REM  هدف: http://130.185.73.157:8040
REM  این فایل فقط deploy\windows\deploy-levino.ps1 را با
REM  دسترسی Administrator اجرا می‌کند؛ کل نصب خودکار است.
REM =====================================================

REM ─── بررسی دسترسی Administrator و ارتقای خودکار ───
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo درخواست دسترسی Administrator ... پنجره UAC را تأیید کنید.
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

echo.
echo ==========================================================
echo   LEVINO - نصب کامل از صفر تا صد
echo   هدف        : http://130.185.73.157:8040
echo   روش نصب    : بومی بدون Docker (Node.js + سرویس ویندوزی)
echo ==========================================================
echo.
echo   این مرحله ممکن است ۵ تا ۱۵ دقیقه طول بکشد:
echo   نصب Node.js → npm ci → دیتابیس → Build → فایروال → سرویس
echo.
echo   *** پنجره را نبندید ***
echo.

cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy\windows\deploy-levino.ps1" -Port 8040 -SiteBaseUrl "http://130.185.73.157:8040"

echo.
echo پایان اجرا. اگر خطایی دیدید، پیام‌های بالا را ذخیره و ارسال کنید.
pause >nul
