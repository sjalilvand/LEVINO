# API نسخه‌بندی‌شده v1 — بر اساس بخش ۲۰ سند جامع

ساختار پاسخ موفق: `{ "ok": true, "data": {...} }`
ساختار پاسخ خطا: `{ "ok": false, "error": { "code", "message", "details?" }, "correlationId": "uuid" }`

احراز هویت: کوکی نشست `levino_session` (HttpOnly). کنترل دسترسی RBAC در هر مسیر اعمال می‌شود.

## احراز هویت

| Method | Endpoint | شرح |
|---|---|---|
| POST | `/api/v1/auth/otp/request` | درخواست OTP با محدودیت نرخ (۱ دقیقه)؛ در توسعه `devCode` برگردانده می‌شود |
| POST | `/api/v1/auth/otp/verify` | تأیید و ساخت نشست؛ ثبت‌نام خودکار؛ ادغام سبد مهمان |
| POST | `/api/v1/auth/logout` | باطل‌کردن نشست |
| GET | `/api/v1/auth/me` | کاربر جاری |

## کاتالوگ

| Method | Endpoint | شرح |
|---|---|---|
| GET | `/api/v1/products` | فهرست/جست‌وجو: `q, category, brand[], min, max, sort, instock, attr.KEY, page` |
| GET | `/api/v1/products/{idOrSku}` | جزئیات + ویژگی پویا + طرح‌های اقساط واجد شرایط |
| GET | `/api/v1/products/{id}/price-history?days=` | تاریخچه قیمت CASH/MARKET + آمار توصیفی |
| GET | `/api/v1/categories` | درخت دسته‌ها با ویژگی‌های پویا |
| GET | `/api/v1/brands` | فهرست برندها |

## سبد و تسویه

| Method | Endpoint | شرح |
|---|---|---|
| GET | `/api/v1/carts/current` | سبد فعال (مهمان با کوکی `levino_cart`) |
| POST | `/api/v1/carts/items` | افزودن با کنترل موجودی |
| PATCH | `/api/v1/carts/items/{itemId}` | تغییر تعداد (۰ = حذف) |
| DELETE | `/api/v1/carts/items/{itemId}` | حذف قلم |
| POST | `/api/v1/checkout/quote` | پیش‌فاکتور: قیمت/موجودی مجدد + تخفیف + ارسال + پیش‌نمایش اقساط |
| POST | `/api/v1/addresses` | افزودن نشانی (GET = فهرست) |

## سفارش

| Method | Endpoint | شرح |
|---|---|---|
| POST | `/api/v1/orders` | ثبت سفارش CASH/INSTALLMENT؛ رزرو موجودی؛ برای نقدی `paymentUrl` برمی‌گردد؛ برای اقساطی درخواست اعتبار SUBMITTED |
| GET | `/api/v1/orders` | سفارش‌های کاربر جاری |
| GET | `/api/v1/orders/{id}` | جزئیات کامل (مالک یا کارکنان) |
| POST | `/api/v1/returns` | درخواست مرجوعی با اقلام |

## پرداخت

| Method | Endpoint | شرح |
|---|---|---|
| POST | `/api/v1/payments/intents` | ایجاد/استفاده مجدد Payment Intent سمت سرور؛ خروجی `gatewayUrl` از آداپتور (SIMULATION → درگاه داخلی / LIVE → StartPay زرین‌پال) |
| GET | `/api/v1/payments/intent/{token}` | اطلاعات برای صفحه درگاه آزمایشی (+ `mode`) |
| POST | `/api/v1/payments/{provider}/callback` | بازگشت از درگاه؛ Verify سمت سرور از طریق آداپتور، تطبیق مبلغ، idempotency (کد ۱۰۱ = ALREADY_FINAL)؛ `result: OK/NOK/UNKNOWN` |
| GET | `/api/v1/payments/zarinpal/callback?Authority=&Status=` | مسیر بازگشت مرورگر از درگاه واقعی زرین‌پال؛ ریدایرکت 302 به `/orders?pay=…&payStatus=…&refId=…` |

### آداپتور زرین‌پال (`src/lib/gateways/zarinpal.ts`)

دو حالت از Setting: `payment_zarinpal_mode` = `SIMULATION` (پیش‌فرض) | `LIVE`. کلیدهای دیگر:
`payment_zarinpal_merchant_id`، `payment_zarinpal_base_url` (تولید: payment.zarinpal.com / سندباکس: sandbox.zarinpal.com)،
`payment_zarinpal_amount_unit` (IRR/IRT)، `site_base_url` (برای ساخت callback مطلق).
در LIVE: `POST /pg/v4/payment/request.json` → `pg/StartPay/{authority}` → callback GET → `POST /pg/v4/payment/verify.json` (کد ۱۰۰/۱۰۱) → refund و unVerified.

## اعتبار و اقساط

| Method | Endpoint | شرح |
|---|---|---|
| GET | `/api/v1/credits/providers` | اعتباردهندگان فعال + طرح‌ها |
| POST | `/api/v1/credits/{provider}/applications` | ثبت/به‌روزرسانی درخواست اعتبار سفارش اقساطی؛ ارسال به شریک از طریق آداپتور |
| GET | `/api/v1/credits/applications/{id}` | استعلام وضعیت + جدول اقساط |
| POST | `/api/v1/credits/webhook/{code}` | وب‌هوک ورودی شریک — امضای HMAC-SHA256 در هدر `x-levino-signature`؛ رویدادها: `application.under_review / action_required / approved / rejected / purchase_confirmed`، `installment.paid` |

## مدیریت (نیازمند نقش کارکنان)

| Method | Endpoint | شرح |
|---|---|---|
| GET/POST | `/api/v1/admin/products` | فهرست/ایجاد محصول (کارخانه → REVIEW) |
| GET/PATCH/DELETE | `/api/v1/admin/products/{id}` | جزئیات/ویرایش (تغییر قیمت → تاریخچه)/غیرفعال‌سازی؛ `stockAdjust` برای موجودی |
| POST/PATCH/DELETE | `/api/v1/admin/categories` | مدیریت دسته‌ها (`?id=` برای PATCH/DELETE) |
| POST/PATCH/DELETE | `/api/v1/admin/categories/{id}/attributes` | ویژگی پویا (`attributeId` برای PATCH/DELETE) |
| GET/POST | `/api/v1/admin/brands` | برندها |
| GET/POST/PATCH | `/api/v1/admin/suppliers` | تأمین‌کنندگان؛ تعلیق/فعال‌سازی |
| GET | `/api/v1/admin/warehouses` | انبارها |
| GET | `/api/v1/admin/orders` | فهرست سفارش‌ها با فیلتر |
| POST | `/api/v1/admin/orders/{id}/status` | گذار وضعیت با اعتبارسنجی نقشه گذار + اثرهای جانبی (رهگیری، کسر/آزادسازی موجودی، رکورد نصب) |
| GET | `/api/v1/admin/payments` | تراکنش‌ها |
| POST | `/api/v1/admin/payments/{id}/refund` | برگشت وجه کامل (فقط نقدی؛ اقساطی از مسیر مرجوعی) — در LIVE از refund.json زرین‌پال؛ در شکست، REFUNDED ثبت نمی‌شود |
| POST | `/api/v1/admin/payments/unverified` | استعلام تراکنش‌های نامشخص (`action: LIST | SYNC`) |
| GET/PUT | `/api/v1/admin/gateway-settings` | وضعیت/تنظیم درگاه پرداخت و اعتباردهندگان؛ PUT فقط ADMIN |
| GET | `/api/v1/admin/credit/providers/{id}/health` | Health Check شریک اعتباری |
| POST | `/api/v1/admin/credit/providers/{id}/simulate-webhook` | شبیه‌سازی رویداد امضاشده شریک (`signatureMode: VALID | INVALID` برای آزمون کنترل امضا) |
| POST | `/api/v1/admin/credit/reconcile` | تطبیق اقساط/تسویه با شریک + ثبت ReconciliationRun |
| GET/POST/PATCH/DELETE | `/api/v1/admin/credit/plans` | طرح‌های اقساط |
| PATCH | `/api/v1/admin/credit/providers/{id}` | فعال/غیرفعال‌سازی شریک |
| GET | `/api/v1/admin/credit/applications` | درخواست‌های اعتبار |
| POST | `/api/v1/admin/credit/applications/{id}/decision` | `under_review / action_required / approve / reject` — تأیید جدول اقساط + Settlement می‌سازد |
| GET/PATCH | `/api/v1/admin/returns` | مرجوعی‌ها؛ تصمیم `approve/reject/received/closed` |
| POST | `/api/v1/admin/returns/{id}/refund` | برگشت وجه؛ سفارش اعتباری بدون `debtAdjusted: true` مسدود است |
| POST | `/api/v1/admin/imports/products` | ورود CSV: multipart `file` + `mode=DRY_RUN|COMMIT` |
| GET | `/api/v1/admin/imports` | تاریخچه کارها |
| GET | `/api/v1/admin/imports/{jobId}` | نتیجه و ردیف‌ها |
| GET | `/api/v1/admin/imports/template` | دانلود قالب CSV استاندارد |
| GET | `/api/v1/admin/imports/{jobId}/report` | گزارش خطا (CSV) |
| GET/POST | `/api/v1/admin/reports/summary` | خلاصه داشبورد |
| GET/POST | `/api/v1/admin/reports/settlements` | تسویه و مغایرت؛ ثبت وصول |
| GET/POST/PATCH | `/api/v1/admin/installations` | برنامه و نتیجه نصب |
| GET | `/api/v1/admin/audit` | لاگ ممیزی با فیلتر `action` |
| GET/PATCH | `/api/v1/admin/users` | کاربران؛ تغییر نقش فقط مدیر کل |
| GET/POST | `/api/v1/admin/external-sources` | منابع بیرونی؛ `POST ?id=` همگام‌سازی فید مجاز (بدون قرارداد → 409) |

## وب‌هوک‌های خروجی (نقشه راه)

طبق سند: `product.updated`، `price.changed`، `inventory.changed`، `order.created/paid/cancelled/delivered`، `payment.succeeded/refunded`، `credit.approved/rejected`، `shipment.delivered`، `return.approved` — با امضا، شناسه یکتا و retry با backoff در فاز بعد پیاده‌سازی می‌شود.

## کدهای خطای مهم

`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `RATE_LIMITED`, `OUT_OF_STOCK`, `QUOTE_ISSUES`, `PLAN_INACTIVE`, `PLAN_AMOUNT`, `PLAN_MONTHS`, `AMOUNT_MISMATCH`, `PROVIDER_MISMATCH`, `BAD_TRANSITION`, `DEBT_ADJUSTMENT_REQUIRED`, `CONTRACT_REQUIRED`, `DUPLICATE_SKU`
