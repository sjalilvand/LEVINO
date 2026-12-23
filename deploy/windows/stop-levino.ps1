# =====================================================================
# LEVINO — توقف کامل برنامه (سرویس ویندوزی + وظیفه زمان‌بند + پردازش‌های node)
# =====================================================================
# این اسکریپت باید قبل از حذف/جایگزینی پوشه C:\levino\current اجرا شود؛
# تا وقتی node.exe در حال اجراست فایل‌های Prisma (query engine) قفل می‌مانند
# و حذف پوشه با خطای «Access denied» شکست می‌خورد.
# استفاده:
#   .\stop-levino.ps1                          (پیش‌فرض: C:\levino و پورت 8040)
#   .\stop-levino.ps1 -InstallDir C:\levino -Port 8040
param(
  [string]$InstallDir = "C:\levino",
  [int]$Port = 8040
)
$ErrorActionPreference = "SilentlyContinue"

# ۱) سرویس ویندوزی (WinSW) — توقف با انتظار تا توقف کامل
$svc = Get-Service -Name "LevinoService" -ErrorAction SilentlyContinue
if ($svc) {
  if ($svc.Status -ne "Stopped") {
    Write-Host "    توقف سرویس ویندوزی LevinoService ..."
    Stop-Service -Name "LevinoService" -Force
    for ($i = 0; $i -lt 30; $i++) {
      Start-Sleep -Seconds 1
      $svc = Get-Service -Name "LevinoService"
      if (-not $svc -or $svc.Status -eq "Stopped") { break }
    }
  }
  $svc = Get-Service -Name "LevinoService" -ErrorAction SilentlyContinue
  if (-not $svc -or $svc.Status -eq "Stopped") {
    Write-Host "    [OK] سرویس ویندوزی LevinoService متوقف شد" -ForegroundColor Green
  } else {
    Write-Host "    [!] سرویس در وضعیت «$($svc.Status)» است" -ForegroundColor Yellow
  }
}

# ۲) وظیفه زمان‌بند (مسیر جایگزین نصب)
Stop-ScheduledTask -TaskName "LEVINO-Start" -ErrorAction SilentlyContinue

# ۳) پردازش‌های node.exe باقی‌مانده متعلق به LEVINO
# WinSW ممکن است فرزند node را بلافاصله نبندد؛ بدون این مرحله فایل‌های پرایسما قفل می‌مانند.
$killed = 0
$procs = Get-CimInstance Win32_Process -Filter "Name='node.exe' OR Name='LevinoService.exe'" -ErrorAction SilentlyContinue
foreach ($p in $procs) {
  $cl = ""
  if ($p.CommandLine) { $cl = $p.CommandLine.ToLower() }
  if ($cl -like "*next start*" -or $cl -like "*next\dist\bin\next*" -or $cl -like "*levinoservice*") {
    Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
    $killed++
  }
}
if ($killed -gt 0) {
  Write-Host "    [OK] تعداد $killed پردازش باقی‌مانده (node/سرویس) بسته شد" -ForegroundColor Green
}
Start-Sleep -Seconds 2

# ۴) اگر پورت هنوز شنونده دارد، پردازش شنونده (node/سرویس) بسته می‌شود
$listeners = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
foreach ($c in $listeners) {
  $proc = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
  if ($proc -and ($proc.ProcessName -eq "node" -or $proc.ProcessName -eq "LevinoService")) {
    Write-Host "    بستن پردازش شنونده پورت $Port (PID $($proc.Id)) ..."
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
  }
}
Start-Sleep -Seconds 2

# ۵) بررسی نهایی آزاد شدن پورت
$still = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($still) {
  $first = $still | Select-Object -First 1
  $proc = Get-Process -Id $first.OwningProcess -ErrorAction SilentlyContinue
  Write-Host "    [!] پورت $Port هنوز توسط فرآیند «$($proc.ProcessName)» (PID $($first.OwningProcess)) اشغال است" -ForegroundColor Yellow
} else {
  Write-Host "    [OK] پورت $Port آزاد شد — آماده استقرار نسخه جدید" -ForegroundColor Green
}
