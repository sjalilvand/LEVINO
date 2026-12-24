# =====================================================================
# LEVINO — استقرار خودکار روی Windows Server 2025 (بدون Docker)
# =====================================================================
# اجرا در PowerShell با دسترسی Administrator:
#   powershell -ExecutionPolicy Bypass -File .\deploy-levino.ps1
# گزینه‌ها:
#   .\deploy-levino.ps1 -Port 8040 -InstallDir "C:\levino" -SourceDir "C:\path\to\levino"
# خروجی:
#   - نصب Node.js LTS در صورت نبود (winget یا MSI رسمی با میرور جایگزین)
#   - ساخت/به‌روزرسانی برنامه در InstallDir، نصب وابستگی‌ها، Build
#   - باز کردن پورت در Windows Firewall
#   - ثبت سرویس ویندوزی WinSW (شروع خودکار با بوت سرور) با جایگزین Task Scheduler
#   - سلامت‌سنجی http://localhost:8040
# =====================================================================
param(
  [int]$Port = 8040,
  [string]$InstallDir = "C:\levino",
  [string]$SourceDir = "",           # پیش‌فرض: پوشه پروژه کنار اسکریپت (..\..)
  [string]$NodeVersion = "22.24.0",  # LTS v22 — برای دانلود مستقیم MSI (با میرور جایگزین)
  [string]$SiteBaseUrl = "http://130.185.73.157:8040"
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Write-Step { param($m) Write-Host "`n==> $m" -ForegroundColor Cyan }
function Write-Ok   { param($m) Write-Host "    [OK] $m" -ForegroundColor Green }
function Write-Warn2{ param($m) Write-Host "    [!] $m" -ForegroundColor Yellow }

# حذف مقاوم پوشه با تلاش مجدد؛ اگر فایل‌ها قفل بودند پوشه به نام موقت منتقل می‌شود
function Remove-DirRobust {
  param([string]$Path, [int]$Attempts = 6)
  if (-not (Test-Path -LiteralPath $Path)) { return $null }
  for ($i = 1; $i -le $Attempts; $i++) {
    try {
      Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction Stop
      return $null
    } catch {
      $msg = ($_.Exception.Message -split "`r?`n")[0]
      Write-Warn2 "حذف نسخه قبلی (تلاش $i از $Attempts) ناموفق بود: $msg"
      Start-Sleep -Seconds 3
    }
  }
  # پوشه هنوز قفل است — تغییر نام (معمولاً حتی با فایل قفل‌شده کار می‌کند)
  $leaf = (Split-Path $Path -Leaf) + ".trash-" + (Get-Date -Format "yyyyMMdd-HHmmss")
  try {
    Rename-Item -LiteralPath $Path -NewName $leaf -ErrorAction Stop
    Write-Warn2 "پوشه قبلی قفل بود؛ به «$leaf» تغییر نام یافت (در پایان استقرار حذف می‌شود)"
    return (Join-Path (Split-Path $Path -Parent) $leaf)
  } catch {
    throw "حذف یا جابه‌جایی پوشه «$Path» ممکن نشد. سرور را یک‌بار Restart کنید و اسکریپت را دوباره اجرا کنید."
  }
}

# ── ۰) پیش‌نیازها ─────────────────────────────────────────────────────
Write-Step "بررسی دسترسی Administrator"
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Write-Warn2 "ارتقای خودکار به دسترسی Administrator (پنجره UAC را تأیید کنید) ..."
  $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", '-Port', "$Port", '-InstallDir', "`"$InstallDir`"", '-NodeVersion', $NodeVersion)
  if ($SiteBaseUrl) { $argList += @('-SiteBaseUrl', "`"$SiteBaseUrl`"") }
  if ($SourceDir)   { $argList += @('-SourceDir', "`"$SourceDir`"") }
  Start-Process powershell.exe -Verb RunAs -ArgumentList ($argList -join ' ')
  exit 0
}
Write-Ok "دسترسی Administrator تأیید شد"

if (-not $SourceDir) {
  $SourceDir = Join-Path $PSScriptRoot "..\.."
}
$SourceDir = (Resolve-Path $SourceDir).Path
Write-Ok "پوشه منبع پروژه: $SourceDir"

# ── ۱) Node.js ───────────────────────────────────────────────────────
Write-Step "بررسی Node.js"
function Get-NodeMajor { param($v) if ($v -match 'v(\d+)\.') { return [int]$Matches[1] } return 0 }
$nodePath = Get-Command node -ErrorAction SilentlyContinue
$needNode = $true
if ($nodePath) {
  $v = & node -v
  if ((Get-NodeMajor $v) -ge 20) { $needNode = $false; Write-Ok "Node.js $v موجود است" }
  else { Write-Warn2 "نسخه Node.js $v قدیمی است (حداقل ۲۰ لازم است)" }
}
if ($needNode) {
  $haveWinget = Get-Command winget -ErrorAction SilentlyContinue
  if ($haveWinget) {
    Write-Host "    نصب Node.js LTS از طریق winget ..."
    & winget install --id OpenJS.NodeJS.LTS --silent --accept-package-agreements --accept-source-agreements
  } else {
    Write-Host "    winget یافت نشد؛ دانلود MSI رسمی Node.js v$NodeVersion ..."
    $msi = Join-Path $env:TEMP "node-v$NodeVersion-x64.msi"
    $msiOk = $false
    foreach ($url in @(
      "https://nodejs.org/dist/v$NodeVersion/node-v$NodeVersion-x64.msi",
      "https://registry.npmmirror.com/-/binary/node/v$NodeVersion/node-v$NodeVersion-x64.msi"
    )) {
      try {
        Write-Host "    دانلود از $url ..."
        Invoke-WebRequest -Uri $url -OutFile $msi -UseBasicParsing -TimeoutSec 900
        if ((Get-Item $msi).Length -gt 10MB) { $msiOk = $true; break }
      } catch { Write-Warn2 "دانلود از این آدرس ناموفق بود" }
    }
    if (-not $msiOk) {
      Write-Warn2 "دانلود Node.js ناموفق بود؛ دستی از https://nodejs.org نصب کنید و دوباره اسکریپت را اجرا کنید."
      exit 1
    }
    Start-Process msiexec.exe -ArgumentList "/i `"$msi`" /qn /norestart" -Wait
  }
  # تازه‌سازی PATH در همین نشست
  $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
  $v = & node -v
  if (-not $v) { Write-Warn2 "نصب Node.js ناموفق بود — به‌صورت دستی از nodejs.org نصب کنید و دوباره اجرا کنید."; exit 1 }
  Write-Ok "Node.js $v نصب شد"
}

# ── ۲) کپی پروژه ─────────────────────────────────────────────────────
Write-Step "آماده‌سازی پوشه نصب: $InstallDir"
New-Item -ItemType Directory -Force -Path $InstallDir, (Join-Path $InstallDir "data"), (Join-Path $InstallDir "logs") | Out-Null

# توقف کامل سرویس/پردازش‌ها پیش از حذف نسخه قبلی — وگرنه فایل‌های پرایسما قفل می‌مانند
Write-Host "    توقف کامل سرویس و پردازش‌های LEVINO ..."
& (Join-Path $PSScriptRoot "stop-levino.ps1") -InstallDir $InstallDir -Port $Port

# پاک‌سازی پوشه‌های موقت (trash) حاصل اجراهای قبلی
Get-ChildItem -LiteralPath $InstallDir -Directory -Filter "current.trash-*" -ErrorAction SilentlyContinue |
  ForEach-Object {
    try { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction Stop; Write-Ok "پوشه قدیمی «$($_.Name)» حذف شد" }
    catch { Write-Warn2 "حذف «$($_.Name)» فعلاً ممکن نشد (بعداً دستی حذف کنید)" }
  }

$oldTrash = Remove-DirRobust (Join-Path $InstallDir "current")
$target = Join-Path $InstallDir "current"
New-Item -ItemType Directory -Force -Path $target | Out-Null

$items = @("src", "public", "prisma", "scripts", "docs", "deploy",
           "package.json", "package-lock.json", "tsconfig.json", "next.config.ts", "postcss.config.mjs", "README.md")
foreach ($i in $items) {
  $src = Join-Path $SourceDir $i
  if (Test-Path $src) {
    Copy-Item $src (Join-Path $target $i) -Recurse -Force
  }
}
# حذف node_modules و .next کپی‌شده در صورت وجود (از build تازه استفاده می‌کنیم)
foreach ($j in @("node_modules", ".next")) {
  $p = Join-Path $target $j
  if (Test-Path $p) { Remove-Item $p -Recurse -Force }
}
Write-Ok "فایل‌های پروژه در $target قرار گرفت"

# ── ۳) متغیرهای محیطی و دیتابیس ──────────────────────────────────────
Write-Step "ساخت فایل تنظیمات (.env)"
$dbFile = (Join-Path $InstallDir "data\levino.db").Replace("\", "/")
$dbExistedBefore = Test-Path $dbFile
$envFile = Join-Path $target ".env"
@"
DATABASE_URL="file:$dbFile"
NODE_ENV=production
PORT=$Port
"@ | Set-Content -Path $envFile -Encoding UTF8
Write-Ok "DATABASE_URL = file:$dbFile"

# ── ۴) نصب وابستگی‌ها ────────────────────────────────────────────────
Write-Step "نصب وابستگی‌ها (npm ci)"
Push-Location $target
try {
  $npmArgs = if (Test-Path "package-lock.json") { @("ci", "--no-audit", "--no-fund") } else { @("install", "--no-audit", "--no-fund") }
  & npm @npmArgs
  if ($LASTEXITCODE -ne 0) {
    Write-Warn2 "نصب از مخزن رسمی npm ناموفق بود؛ تلاش با میرور npmmirror ..."
    & npm @npmArgs --registry=https://registry.npmmirror.com
  }
  if ($LASTEXITCODE -ne 0) { throw "npm install ناموفق بود — اتصال اینترنت سرور را بررسی کنید" }
  Write-Ok "وابستگی‌ها نصب شد"
} finally { Pop-Location }

# ── ۵) دیتابیس ───────────────────────────────────────────────────────
Write-Step "ایجاد/به‌روزرسانی دیتابیس SQLite (prisma db push)"
Push-Location $target
try {
  & npx prisma db push --skip-generate
  if ($LASTEXITCODE -ne 0) { throw "prisma db push ناموفق بود" }
  Write-Ok "دیتابیس آماده است: $dbFile"

  # seed فقط در نصب تازه اجرا می‌شود تا داده‌های واقعی سرور پاک نشود
  if (-not $dbExistedBefore) {
    Write-Host "    نصب تازه — بارگذاری داده‌های اولیه (seed) ..."
    & npm run db:seed
    if ($LASTEXITCODE -ne 0) { throw "seed ناموفق بود" }
    Write-Ok "داده‌های اولیه ثبت شد (دسته‌ها، محصولات نمونه، کاربر مدیر، طرح‌های اقساط)"
  } else {
    Write-Ok "دیتابیس موجود است — داده‌ها دست‌نخورده ماند"
  }

  # محتوای نمونه idempotent (کد تخفیف خوش‌آمدگویی + نظرات نمونه) — در نصب تازه و به‌روزرسانی
  & npm run db:demo
  if ($LASTEXITCODE -ne 0) { Write-Warn2 "محتوای نمونه ثبت نشد (غیرمغایرتی‌ساز — ادامه می‌دهیم)" }
  else { Write-Ok "محتوای نمونه آماده است (کد WELCOME10 و نظرات نمونه)" }
} finally { Pop-Location }

# ── ۶) Build تولیدی ──────────────────────────────────────────────────
Write-Step "ساخت نسخه تولیدی (next build)"
Push-Location $target
try {
  & npm run build
  if ($LASTEXITCODE -ne 0) { throw "next build ناموفق بود" }
  Write-Ok "Build با موفقیت انجام شد"
} finally { Pop-Location }

# ── ۷) فایروال ───────────────────────────────────────────────────────
Write-Step "باز کردن پورت $Port در Windows Firewall"
$ruleName = "LEVINO-$Port"
$existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if ($existing) { Set-NetFirewallRule -DisplayName $ruleName -Enabled True }
else {
  New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow `
    -Protocol TCP -LocalPort $Port -Profile Any | Out-Null
}
Write-Ok "قانون فایروال «$ruleName» آماده است (TCP/$Port)"

# ── ۸) سرویس ویندوزی ─────────────────────────────────────────────────
Write-Step "ثبت سرویس ویندوزی LEVINO (شروع خودکار با بوت سرور)"
$serviceName = "LevinoService"
$serviceExe = Join-Path $InstallDir "$serviceName.exe"
$winswUrl = "https://github.com/winsw/winsw/releases/download/v2.12.0/WinSW-x64.exe"
$useWinSw = $true

Stop-Service -Name $serviceName -Force -ErrorAction SilentlyContinue
sc.exe delete $serviceName | Out-Null
Start-Sleep -Seconds 2

if (-not (Test-Path $serviceExe)) {
  # اولویت با نسخه همراه بسته — نصب بدون نیاز به اینترنت/GitHub
  $vendorExe = Join-Path $PSScriptRoot "vendor\WinSW-x64.exe"
  if (Test-Path $vendorExe) {
    Copy-Item $vendorExe $serviceExe -Force
    Write-Ok "WinSW از بسته محلی (vendor) کپی شد — بدون نیاز به اینترنت"
  }
}
if (-not (Test-Path $serviceExe)) {
  try {
    Write-Host "    دانلود WinSW از GitHub ..."
    Invoke-WebRequest -Uri $winswUrl -OutFile $serviceExe -UseBasicParsing
    Write-Ok "WinSW دانلود شد"
  } catch {
    Write-Warn2 "دانلود WinSW ناموفق بود: $($_.Exception.Message)"
    $useWinSw = $false
  }
}

$nodeExe = (Get-Command node).Source
if ($useWinSw) {
  $xmlPath = Join-Path $InstallDir "$serviceName.xml"
  @"
<service>
  <id>$serviceName</id>
  <name>LEVINO Smart Store</name>
  <description>LEVINO - سامانه فروشگاه هوشمند لوازم خانگی (Next.js) روی پورت $Port</description>
  <executable>$nodeExe</executable>
  <arguments>node_modules\next\dist\bin\next start -H 0.0.0.0 -p $Port</arguments>
  <workingdirectory>$target</workingdirectory>
  <env name="NODE_ENV" value="production"/>
  <env name="PORT" value="$Port"/>
  <env name="DATABASE_URL" value="file:$dbFile"/>
  <logpath>$(Join-Path $InstallDir "logs")</logpath>
  <log mode="roll-by-size">
    <sizethreshold>10240</sizethreshold>
    <keepfiles>8</keepfiles>
  </log>
  <onfailure action="restart" delay="10 sec"/>
  <onfailure action="restart" delay="20 sec"/>
  <startmode>Automatic</startmode>
  <delayedAutoStart>true</delayedAutoStart>
</service>
"@ | Set-Content -Path $xmlPath -Encoding UTF8

  & $serviceExe install | Out-Null
  if ($LASTEXITCODE -eq 0) {
    Write-Ok "سرویس «$serviceName» ثبت شد (Automatic / Delayed Start)"
  } else {
    Write-Warn2 "ثبت سرویس WinSW ناموفق بود؛ از Task Scheduler استفاده می‌شود"
    $useWinSw = $false
  }
}

if (-not $useWinSw) {
  # جایگزین: اجرای خودکار با Task Scheduler در زمان بوت
  $startScript = Join-Path $InstallDir "start-levino.ps1"
  $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-ExecutionPolicy Bypass -WindowStyle Hidden -File `"$startScript`" -Port $Port"
  $trigger = New-ScheduledTaskTrigger -AtStartup
  $principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
  $settings = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable
  Register-ScheduledTask -TaskName "LEVINO-Start" -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
  Write-Ok "وظیفه زمان‌بند «LEVINO-Start» برای شروع خودکار ثبت شد"
}

# ── ۹) شروع و سلامت‌سنجی ─────────────────────────────────────────────
Write-Step "شروع سرویس و بررسی سلامت"
if ($useWinSw) {
  & $serviceExe start
} else {
  Start-ScheduledTask -TaskName "LEVINO-Start"
}

$ok = $false
for ($i = 0; $i -lt 45; $i++) {
  Start-Sleep -Seconds 2
  try {
    $r = Invoke-WebRequest -Uri "http://localhost:$Port/" -UseBasicParsing -TimeoutSec 5
    if ($r.StatusCode -eq 200) { $ok = $true; break }
  } catch { }
}
if ($ok) {
  # حذف پوشه قدیمی که در ابتدای کار قفل بود (اکنون پردازش‌ها بسته شده‌اند)
  if ($oldTrash -and (Test-Path -LiteralPath $oldTrash)) {
    try {
      Remove-Item -LiteralPath $oldTrash -Recurse -Force -ErrorAction Stop
      Write-Ok "پوشه قدیمی «$(Split-Path $oldTrash -Leaf)» حذف شد"
    } catch {
      Write-Warn2 "حذف پوشه قدیمی «$(Split-Path $oldTrash -Leaf)» بعداً به‌صورت دستی انجام شود"
    }
  }
  Write-Host ""
  Write-Host "=====================================================" -ForegroundColor Green
  Write-Host "  LEVINO بالا آمد:" -ForegroundColor Green
  Write-Host "  داخلی سرور : http://localhost:$Port" -ForegroundColor Green
  if ($SiteBaseUrl) { Write-Host "  عمومی      : $SiteBaseUrl" -ForegroundColor Green }
  Write-Host "  پنل مدیریت : http://localhost:$Port/admin" -ForegroundColor Green
  Write-Host "  پنل درگاه  : http://localhost:$Port/admin/gateway" -ForegroundColor Green
  Write-Host "  سرویس ویندوز: LevinoService (شروع خودکار با بوت سرور)" -ForegroundColor Green
  Write-Host "  لاگ‌ها      : $InstallDir\logs" -ForegroundColor Green
  Write-Host "  مدیریت سرویس: Get-Service LevinoService | Start-Service | Stop-Service" -ForegroundColor Green
  Write-Host "=====================================================" -ForegroundColor Green
} else {
  Write-Warn2 "پاسخ HTTP دریافت نشد. لاگ‌ها را بررسی کنید: $(Join-Path $InstallDir 'logs')"
  exit 1
}
