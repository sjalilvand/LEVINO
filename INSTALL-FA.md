# LEVINO — نصب از صفر تا صد روی Windows Server 2025 (بدون Docker)

این بسته **کامل و مستقل** است: روی سرور هیچ پیش‌نیازی نصب نیست و لازم نیست هم باشد. فقط این ZIP + اتصال اینترنت کافی است. خودِ اسکریپت Node.js، وابستگی‌ها، دیتابیس، نسخه Build، فایروال و سرویس ویندوزی را نصب و پیکربندی می‌کند.

**هدف:** سامانه روی `http://130.185.73.157:8040` بالا بیاید.

---

## محتوای بسته

| مسیر | توضیح |
|---|---|
| `INSTALL.bat` | نصب‌کننده یک‌کلیکی (دوکلیک کنید — همین!) |
| `src/` ، `public/` ، `prisma/` | سورس کامل سامانه (Next.js + Prisma + SQLite) |
| `deploy/windows/` | اسکریپت‌های استقرار و مدیریت سرویس |
| `deploy/windows/vendor/WinSW-x64.exe` | سرویس‌ساز همراه بسته — نصب بدون نیاز به GitHub |
| `docs/` | مستندات فنی، API و نقشه راه |
| `deploy/windows/DEPLOY-README.md` | راهنمای کامل استقرار و اتصال واقعی پس از قرارداد |

---

## گام ۱ — انتقال و استخراج روی سرور

1. فایل ZIP را به سرور منتقل کنید (کپی/پیست در RDP، یا دانلود مستقیم روی سرور).
2. راست‌کلیک → **Extract All** → مسیر مثلاً `C:\levino-src`
3. داخل پوشه استخراج‌شده باید این‌ها را ببینید: `INSTALL.bat` ، `src` ، `deploy` ، `package.json` و …

## گام ۲ — نصب (از صفر تا صد)

### روش الف — دوکلیک (پیشنهادی)

روی **`INSTALL.bat`** دوکلیک کنید؛ اگر پنجره UAC باز شد تأیید کنید. نصب خودکار تا ۵ تا ۱۵ دقیقه طول می‌کشد. در پایان پیام سبز «LEVINO بالا آمد» را می‌بینید.

### روش ب — دستور PowerShell

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
cd C:\levino-src\deploy\windows
.\deploy-levino.ps1 -Port 8040 -SiteBaseUrl "http://130.185.73.157:8040"
```

**کارهایی که اسکریپت به‌ترتیب انجام می‌دهد:**

1. ارتقای خودکار به Administrator و بررسی پیش‌نیازها
2. نصب **Node.js LTS v22** (اول winget؛ در نبود آن دانلود MSI از nodejs.org و در صورت خطا **میرور جایگزین**)
3. کپی پروژه در `C:\levino\current`
4. ساخت `.env` با `DATABASE_URL=file:C:/levino/data/levino.db` و `PORT=8040`
5. `npm ci` — نصب وابستگی‌ها و تولید Prisma Client (با تلاش مجدد از میرور npmmirror)
6. `prisma db push` — ساخت دیتابیس SQLite (+ seed داده‌های اولیه فقط در نصب تازه)
7. `next build` — ساخت نسخه تولیدی
8. باز کردن پورت 8040 در **Windows Firewall** (قانون `LEVINO-8040`)
9. ثبت **سرویس ویندوزی `LevinoService`** — شروع خودکار با بوت سرور + ری‌استارت خودکار در خرابی + لاگ در `C:\levino\logs`
10. سلامت‌سنجی تا پاسخ HTTP 200

## گام ۳ — بازدید و ورود

| آدرس | توضیح |
|---|---|
| `http://130.185.73.157:8040` | فروشگاه |
| `http://130.185.73.157:8040/admin` | پنل مدیریت |
| `http://130.185.73.157:8040/admin/gateway` | پنل درگاه و اتصالات (زرین‌پال/اعتباردهنده) |

**ورود مدیر در حالت شبیه‌سازی پیامک:**

1. در صفحه ورود، شماره مدیر را وارد کنید: `09120000001` (مشتری دمو: `09120000010`)
2. «دریافت کد تأیید» بزنید
3. چون سرویس پیامک هنوز بسته نشده، **کد آزمایشی روی همان صفحه نمایش داده می‌شود** («شبیه‌سازی پیامک — کد آزمایشی») — همان را وارد کنید و وارد شوید.

---

## دستورهای روزمره

| عملیات | دستور |
|---|---|
| وضعیت سرویس | `Get-Service LevinoService` |
| شروع / توقف | `Start-Service LevinoService` / `Stop-Service LevinoService` |
| شروع با اسکریپت | `C:\levino-src\deploy\windows\start-levino.ps1` |
| توقف با اسکریپت | `C:\levino-src\deploy\windows\stop-levino.ps1` |
| به‌روزرسانی کد و Build مجدد | `C:\levino-src\deploy\windows\update-levino.ps1` |
| محتوای نمونه idempotent (کد تخفیف WELCOME10 + نظرات نمونه) | `cd C:\levino\current && npm run db:demo` |
| مشاهده زنده لاگ | `Get-Content C:\levino\logs\LevinoService.out.log -Tail 100 -Wait` |
| حذف کامل استقرار (دیتابیس می‌ماند) | `C:\levino-src\deploy\windows\uninstall-levino.ps1` |

> `deploy-levino.ps1` idempotent است؛ اجرای مجدد = به‌روزرسانی. دیتابیس در `C:\levino\data\levino.db` دست‌نخورده می‌ماند و seed فقط در نصب تازه اجرا می‌شود.

## تغییر پورت

```powershell
C:\levino-src\deploy\windows\deploy-levino.ps1 -Port 9000
```
فایروال و سرویس خودکار به‌روز می‌شوند. اگر پورت اشغال است: `netstat -ano | findstr :8040`

## عیب‌یابی

| مشکل | بررسی/راه‌حل |
|---|---|
| صفحه از بیرون باز نمی‌شود | ۱) قانون فایروال `LEVINO-8040` ۲) **Security Group / فایروال پنل سرور ابری** — پورت 8040 را آنجا هم باز کنید ۳) `Invoke-WebRequest http://localhost:8040` روی خود سرور |
| سرویس بالا نمی‌آید | لاگ‌ها: `C:\levino\logs\LevinoService.err.log` و `.out.log` |
| خطای دانلود Node/npm | اسکریپت خودش با میرور `npmmirror` تلاش می‌کند؛ برای نصب کامل آفلاین بخش «گام ۳» در `deploy\windows\DEPLOY-README.md` |
| خطای DATABASE_URL | فایل `C:\levino\current\.env` باید `file:C:/levino/data/levino.db` باشد (اسلش رو به جلو) |
| صفحه سفید/خطای build | `cd C:\levino\current && npm run build` و دوباره `Start-Service LevinoService` |
| خطای «Access denied / file locked» هنگام به‌روزرسانی | در نسخه‌های قدیمی‌تر پردازش `node.exe` کامل بسته نمی‌شد. از نسخه v1.1.1 اسکریپت خودش سرویس و پردازش‌ها را می‌بندد و پوشه قفل را به `current.trash-…` منتقل می‌کند. اگر باز هم خطای قفل دیدید: سرور را یک‌بار Restart و دستور را تکرار کنید (دیتابیس حفظ می‌شود) |

---

## حالت شبیه‌سازی و اتصال واقعی پس از عقد قرارداد (طبق ROADMAP)

تا قبل از قرارداد، **همه‌چیز شبیه‌سازی است و هیچ تراکنش واقعی انجام نمی‌شود**:

- **پرداخت (زرین‌پال):** درگاه داخلی `/mock-payment` فعال است. کد کامل REST نسخه ۴ زرین‌پال (request/verify/refund/استعلام تراکنش نامشخص) آماده است: `src/lib/gateways/zarinpal.ts`. پس از پذیرندگی فقط از پنل `/admin/gateway`: ثبت Merchant ID → تغییر حالت به LIVE → تنظیم «آدرس پایه سایت» روی `http://130.185.73.157:8040`.
- **اولین اعتباردهنده (خرید اقساطی):** شریک نمونه «تارا» در حالت شبیه‌سازی؛ آداپتور کامل با Health Check، درخواست اعتبار، وب‌هوک امضادار HMAC-SHA256 و تطبیق اقساط آماده است: `src/lib/gateways/credit.ts`. پس از قرارداد: ثبت baseUrl/apiKey از پنل → حالت LIVE → ثبت آدرس وب‌هوک نزد شریک: `http://130.185.73.157:8040/api/v1/credits/webhook/{code}`.

جزئیات گام‌به‌گام: `deploy\windows\DEPLOY-README.md`

## نکته امنیتی مهم

اگر توکن دسترسی GitHub در گفتگو/چت به اشتراک گذاشته شده است، پس از پایان کار حتماً آن را از **GitHub → Settings → Developer settings → Personal access tokens** لغو (Revoke) کنید.
