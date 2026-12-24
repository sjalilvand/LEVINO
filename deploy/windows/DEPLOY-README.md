# استقرار LEVINO روی Windows Server 2025 — بدون Docker

این بسته، سامانه را به‌صورت **بومی (Native)** روی ویندوز سرور اجرا می‌کند: Node.js + Windows Service. داکر لازم نیست.

هدف: سامانه روی آدرس `http://130.185.73.157:8040` بالا بیاید.

---

## گام ۰ — پیش‌نیازها (یک‌بار)

1. **Windows Server 2025** با دسترسی Administrator (RDP).
2. دسترسی اینترنت برای دانلود Node.js و WinSW (اگر سرور اینترنت ندارد، گام «نصب آفلاین» پایین را ببینید).
3. فایل‌های پروژه را روی سرور کپی کنید، مثلاً در `C:\levino-src` (کل پوشه `levino` مخزن، شامل پوشه `deploy`).

> پورت‌های 80/443 اشغال نیستند؛ سامانه مستقیماً روی **8040** با `next start` اجرا می‌شود. نیازی به IIS نیست.

## گام ۱ — اجرای نصاب

**ساده‌ترین راه (بسته ZIP):** در ریشه بسته روی `INSTALL.bat` دوکلیک کنید — ارتقای خودکار Administrator و نصب کامل یک‌مرحله‌ای.

یا در PowerShell با اجرا به‌عنوان Administrator:

```powershell
cd C:\levino-src\deploy\windows
powershell -ExecutionPolicy Bypass -File .\deploy-levino.ps1 -Port 8040 -SiteBaseUrl "http://130.185.73.157:8040"
```

اسکریپت به‌ترتیب این کارها را انجام می‌دهد:

1. بررسی دسترسی Administrator
2. Node.js LTS این نسخه: **v22.24.0** — اسکریپت در نبود winget، MSI را از nodejs.org و در صورت خطا از میرور جایگزین می‌گیرد
3. کپی پروژه در `C:\levino\current`
4. ساخت `.env` با `DATABASE_URL=file:C:/levino/data/levino.db` و `PORT=8040`
5. `npm ci` → نصب وابستگی‌ها و تولید Prisma Client
6. `prisma db push` → ساخت دیتابیس SQLite (و seed فقط در نصب تازه)
7. `npm run build` → ساخت نسخه تولیدی
8. باز کردن پورت 8040 در Windows Firewall (قانون `LEVINO-8040`)
9. ثبت **سرویس ویندوزی `LevinoService`** با WinSW — شروع خودکار با بوت سرور + ری‌استارت خودکار در خرابی + لاگ در `C:\levino\logs`
10. سلامت‌سنجی `http://localhost:8040` تا پاسخ 200

اگر همه‌چیز سبز بود، سامانه از این آدرس‌ها در دسترس است:

- فروشگاه: `http://130.185.73.157:8040`
- پنل مدیریت: `http://130.185.73.157:8040/admin`
- پنل درگاه و اتصالات: `http://130.185.73.157:8040/admin/gateway`

## گام ۲ — دستورهای روزمره

| عملیات | دستور |
|---|---|
| وضعیت سرویس | `Get-Service LevinoService` |
| شروع | `C:\levino-src\deploy\windows\start-levino.ps1` یا `Start-Service LevinoService` |
| توقف | `C:\levino-src\deploy\windows\stop-levino.ps1` |
| به‌روزرسانی کد و Build مجدد | `C:\levino-src\deploy\windows\update-levino.ps1` |
| مشاهده لاگ | `Get-Content C:\levino\logs\LevinoService.out.log -Tail 100 -Wait` |
| حذف استقرار | `C:\levino-src\deploy\windows\uninstall-levino.ps1` |

> `deploy-levino.ps1` idempotent است؛ اجرای مجدد آن یعنی «به‌روزرسانی» — کد جدید کپی، Build و سرویس ری‌استارت می‌شود و **دیتابیس در `C:\levino\data\levino.db` دست‌نخورده می‌ماند** (seed فقط در نصب تازه اجرا می‌شود).

## گام ۳ — نصب آفلاین (اگر سرور اینترنت ندارد)

1. روی یک ماشین متصل، دانلود کنید:
   - Node.js LTS x64 MSI از `https://nodejs.org/dist/` (مثلاً `node-v22.24.0-x64.msi`)
   - (WinSW نیازی به دانلود ندارد — نسخه همراه بسته در `deploy\windows\vendor\WinSW-x64.exe` هست)
2. MSI را روی سرور نصب کنید و `deploy\windows\vendor\WinSW-x64.exe` را با نام `LevinoService.exe` در `C:\levino\` کپی کنید.
3. پوشه `node_modules` را روی ماشین متصل با `npm ci` بسازید و همراه پروژه کپی کنید؛ سپس روی سرور:

```powershell
cd C:\levino\current
npx prisma db push
npm run build
C:\levino\LevinoService.exe install
C:\levino\LevinoService.exe start
```

## اشکال‌زدایی

| علامت | بررسی |
|---|---|
| صفحه باز نمی‌شود از بیرون | قانون فایروال `LEVINO-8040`، Security Group/فایروال داده‌کلوید، و درست بودن `-SiteBaseUrl` |
| سرویس بالا نمی‌آید | `C:\levino\logs\LevinoService.err.log` و `.out.log` |
| خطای DATABASE_URL | فایل `C:\levino\current\.env` باید `file:C:/levino/data/levino.db` باشد (با اسلش رو به جلو) |
| پرداخت کار نمی‌کند | پنل `/admin/gateway` ← حالت «شبیه‌سازی» فعال است؛ `site_base_url` را روی `http://130.185.73.157:8040` بگذارید تا callback درگاه درست ساخته شود |
| خطای «Access to the path … denied» هنگام حذف `current` | فایل پرایسما (`query_engine-windows.dll.node`) توسط `node.exe` در حال اجرا قفل شده است. از نسخه v1.1.1 اسکریپت پیش از حذف، سرویس و همه پردازش‌های node را می‌بندد و در صورت قفل، پوشه را به `current.trash-…` تغییر نام می‌دهد و در پایان حذف می‌کند. در اجراهای قدیمی‌تر: `C:\levino\deploy\windows\stop-levino.ps1 -InstallDir C:\levino -Port 8040` را اجرا کنید و اگر باز نشد سرور را Restart کنید |

---

## اتصال واقعی پس از عقد قرارداد (طبق ROADMAP)

### زرین‌پال (درگاه پرداخت)

کد کامل REST نسخه ۴ پیاده‌سازی شده است: `src/lib/gateways/zarinpal.ts`
(request → StartPay → callback GET → verify سمت سرور → refund → استعلام تراکنش نامشخص).

پس از پذیرندگی، در پنل `/admin/gateway`:

1. **Merchant ID** پذیرنده را وارد کنید.
2. **حالت اجرا** را به «واقعی (LIVE)» تغییر دهید و ذخیره کنید.
3. `آدرس پایه سایت` را روی `http://130.185.73.157:8040` تنظیم کنید تا `callback_url` درست ساخته شود.
4. اگر حساب پذیرنده تومانی است، «واحد مبلغ» را روی IRT بگذارید (دیتابیس ریال ذخیره می‌کند و تبدیل خودکار انجام می‌شود).
5. برای تست بدون ریسک، ابتدا `آدرس پایه درگاه` را روی `https://sandbox.zarinpal.com` بگذارید.

### اعتباردهنده اول (خرید اقساطی)

کد آداپتور شریک پیاده‌سازی شده است: `src/lib/gateways/credit.ts`
(Health Check، Create Application، Confirm/Cancel، Reconciliation، وب‌هوک امضادار HMAC-SHA256).

پس از عقد قرارداد با شریک، در پنل `/admin/gateway` برای همان شریک:

1. `آدرس پایه API شریک` و کلید API را ثبت کنید (مسیرهای پیش‌فرض در `src/lib/gateways/credit.ts` قابل هم‌ترازسازی با مستندات شریک است).
2. حالت را به «واقعی» تغییر دهید و شریک را «فعال» کنید.
3. آدرس وب‌هوک شریک را در پنل خودشان این‌طور ثبت کنید: `http://130.185.73.157:8040/api/v1/credits/webhook/{code}` با هدر `x-levino-signature` (HMAC-SHA256 متن خام بدنه با webhookSecret که در همان صفحه نمایش داده می‌شود).
4. با دکمه «شبیه‌سازی وب‌هوک امضاشده» و «آزمون امضای نامعتبر» کل مسیر را قبل از اتصال واقعی بیازمایید.

> تا قبل از عقد قرارداد، همه‌چیز در حالت شبیه‌سازی است: درگاه داخلی `/mock-payment` و پاسخ‌های نمونه شریک اعتباری — بدون هیچ تراکنش واقعی.
