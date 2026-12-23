# نقشه راه پیاده‌سازی — تطبیق با بخش ۲۵ سند

## وضعیت فعلی (این مخزن)

| فاز سند | وضعیت | خروجی در این نسخه |
|---|---|---|
| ۱ هسته فروشگاه | ✔ پیاده‌سازی شد | هویت OTP، درخت دسته با ویژگی پویا، محصول، تصویر، جست‌وجوی نرمال‌شده، سبد، سفارش نقدی |
| ۲ تأمین‌کننده | ✔ پیاده‌سازی شد | پنل کارخانه با محدودیت دامنه، ورود CSV با Dry Run، موجودی و قیمت، تعلیق |
| ۳ عملیات و پرداخت | ✔ آداپتور آماده اتصال | آداپتور زرین‌پال با دو حالت **SIMULATION/LIVE** (`src/lib/gateways/zarinpal.ts`): request/verify/refund/unVerified نسخه ۴، callback GET+POST، idempotency، تطبیق مبلغ. حالت فعلی شبیه‌سازی؛ پس از پذیرندگی فقط Merchant ID و تغییر حالت از پنل `/admin/gateway` |
| ۴ اقساط | ✔ آداپتور آماده اتصال | آداپتور اعتباردهنده (`src/lib/gateways/credit.ts`): Health Check، Create Application، Confirm/Cancel، Reconciliation، وب‌هوک امضادار HMAC-SHA256 (`/api/v1/credits/webhook/{code}`)، شبیه‌ساز رویداد از پنل. حالت فعلی شبیه‌سازی؛ پس از قرارداد شریک فقط پیکربندی و تغییر حالت |
| ۵ منابع بیرونی | ◑ Connector فید | ثبت منابع، همگام‌سازی فید مجاز، تاریخچه قیمت دو منبعی؛ خزش بدون مجوز پیاده نشده (مطابق سند) |
| ۶ توسعه | ✗ | اعتباردهنده دوم/سوم، خرید سازمانی کامل، CRM، باشگاه مشتریان |

## تست‌های اجراشده در این تحویل (۳۱ کنترل — همه موفق)

- ورود OTP مدیر و مشتری، فهرست محصولات (۲۴ کالا)
- جریان کامل خرید نقدی: سفارش → Payment Intent → درگاه شبیه‌سازی → Verify سمت سرور → CONFIRMED
- idempotency callback (نتیجه ALREADY_FINAL) و callback GET واقعی زرین‌پال (ریدایرکت 302 به سفارش‌ها)
- استعلام تراکنش نامشخص از پنل (در حالت شبیه‌سازی فهرست خالی)
- جریان کامل خرید اقساطی: سفارش → ارسال به شریک اعتباری (شبیه‌سازی) → Health Check → وب‌هوک امضاشده/امضای نامعتبر → تأیید خرید → جدول اقساط → تسویه مستقل
- تطبیق اقساط (Reconciliation) و ثبت ReconciliationRun
- برگشت وجه از طریق آداپتور درگاه (REFUNDED)
- تنظیمات درگاه از پنل: mode/Merchant ID/site_base_url/واحد مبلغ
- ۲۴ صفحه فروشگاه/پنل — HTTP 200

## استقرار روی Windows Server 2025 (بدون Docker)

بسته استقرار در `deploy/windows/`:

- `deploy-levino.ps1` — نصب یک‌مرحله‌ای: Node.js LTS، کپی پروژه، npm ci، prisma db push + seed (فقط نصب تازه)، next build، فایروال پورت 8040، سرویس ویندوزی WinSW (شروع خودکار با بوت) با جایگزین Task Scheduler، سلامت‌سنجی
- `start-levino.ps1` / `stop-levino.ps1` / `update-levino.ps1` / `uninstall-levino.ps1`
- `install.bat` (ریشه بسته) — نصب‌کننده یک‌کلیکی ZIP (ارتقای خودکار Administrator + اجرای deploy)
- WinSW همراه بسته: `deploy/windows/vendor/WinSW-x64.exe` — نصب آفلاین بدون نیاز به GitHub
- راهنمای کامل فارسی: `deploy/windows/DEPLOY-README.md` و `INSTALL-FA.md` (از صفر تا صد)
- بسته ZIP نصبی تحویل شد: `LEVINO-v1.0.0-windows-deploy.zip`

هدف: `http://130.185.73.157:8040`

## نسخه 1.1.1 — اصلاح اسکریپت به‌روزرسانی روی سرور واقعی

- **ریشه خطای «Access to the path … query_engine-windows.dll.node denied» هنگام به‌روزرسانی:** `stop-levino.ps1` دنبال `LevinoService.exe` در پوشه منبع ZIP می‌گشت (نه `C:\levino`) و شاخه جایگزین آن با `Get-Process` دنبال خاصیت `CommandLine` می‌گشت که وجود ندارد — در نتیجه سرویس واقعاً بسته نمی‌شد، `node.exe` در حال اجرا فایل پرایسما را قفل نگه می‌داشت و حذف `current` شکست می‌خورد. `update-levino.ps1` هم کد خروج deploy را بررسی نمی‌کرد و با وجود خطا پیام «به‌روزرسانی کامل شد» چاپ می‌شد.
- **اصلاحات v1.1.1:** توقف واقعی سرویس با انتظار تا Stopped، بستن پردازش‌های باقی‌مانده node/سرویس از طریق `Get-CimInstance Win32_Process` (CommandLine واقعی)، آزادسازی پورت با `Get-NetTCPConnection`، حذف مقاوم پوشه با ۶ بار تلاش مجدد + انتقال به `current.trash-…` در صورت قفل + حذف خودکار در پایان استقرار موفق + پاک‌سازی trashهای اجراهای قبلی، توقف کامل پیش از حذف در خود `deploy-levino.ps1`، ارتقای خودکار Administrator در `update-levino.ps1`، بررسی `$LASTEXITCODE` و پیام خطای واقعی به‌جای موفقیت کاذب، و پاس‌دادن `-InstallDir` در ارتقای خودکار deploy.

## کارهای بعدی (اولویت‌دار)

1. **عقد قرارداد پذیرندگی زرین‌پال** → ثبت Merchant ID از `/admin/gateway` → تغییر حالت به LIVE → تست سندباکس (`payment_zarinpal_base_url=sandbox.zarinpal.com`) → تولید.
2. **عقد قرارداد اولین اعتباردهنده** → ثبت baseUrl/apiKey از `/admin/gateway` → هم‌ترازسازی مسیرها با مستندات شریک → تغییر حالت به LIVE → ثبت آدرس وب‌هوک نزد شریک.
3. ورود Excel واقعی (xlsx) و ZIP تصاویر با اتصال نام فایل به SKU.
4. احراز چندمرحله‌ای مدیران و محدودیت نرخ قوی‌تر (صف Redis).
5. خرید سازمانی: قرارداد، کارکنان مجاز، سقف، کسر از حقوق با کنترل سرمایه در گردش.
6. آزمون‌ها: Unit (اقساط/تخفیف/وضعیت‌ها)، Integration، E2E، Load، Security طبق بخش ۲۴ سند.
7. Observer/Prometheus/Grafana/Sentry و پشتیبان‌گیری آزمایش‌شده.
8. OpenSearch برای جست‌وجوی فارسی در مقیاس، PWA، وب‌هوک‌های خروجی امضادار.
