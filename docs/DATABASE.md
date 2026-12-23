# مدل داده — بر اساس بخش ۱۹ سند جامع

مبالغ پولی: عدد صحیح **BigInt با واحد ریال (IRR)**. زمان: UTC در دیتابیس، نمایش شمسی (تقویم جلالی) در UI.
سوابق مالی و تاریخی حذف فیزیکی نمی‌شوند؛ اصلاح با رویداد معکوس/نسخه جدید انجام می‌شود.
وضعیت‌ها به‌صورت String با ثابت‌های `src/lib/status.ts` (سازگار SQLite/PostgreSQL).

## هسته هویت و دسترسی

| جدول | داده |
|---|---|
| users, sessions, otp_codes | کاربران، نشست‌ها، کد یک‌بارمصرف موبایلی |
| addresses | نشانی‌های تحویل |
| supplier, supplier_user, contract | کارخانه، کاربران دامنه‌دار، قرارداد و کمیسیون |

## کاتالوگ و انبار

| جدول | داده |
|---|---|
| brand, category (خودارجاعی والد/فرزند), category_attribute | برند، درخت دسته، ویژگی پویا (STRING/NUMBER/BOOLEAN/ENUM + واحد + اجباری + فیلتر) |
| product, product_attribute, product_image, product_document | محصول، مقادیر ویژگی، تصاویر با ترتیب، اسناد ضمانت/دفترچه |
| warehouse, inventory_balance, stock_movement | انبار چندتأمین‌کننده‌ای، موجودی + رزرو، گردش موجودی |

## قیمت و منابع بیرونی

| جدول | داده |
|---|---|
| price_history | snapshot قیمت (منبع: INTERNAL/MARKET/فید؛ نوع: CASH/MARKET/SUPPLIER/CREDIT) با زمان و کیفیت |
| external_source, external_record | منابع بیرونی مجاز، رکورد دریافتی با شناسه خارجی، تطبیق و زمان |

## فروش

| جدول | داده |
|---|---|
| cart, cart_item | سبد مهمان/عضو با ادغام |
| coupon | کد تخفیف درصدی/مبلغی با سقف مصرف و حداقل سبد |
| order, order_item, order_status_history | سفارش چندقلمی، snapshot قیمت، تاریخچه وضعیت |

## پرداخت و اعتبار

| جدول | داده |
|---|---|
| payment, payment_attempt, refund | تراکنش با intentToken یکتا، تلاش‌ها، برگشت وجه |
| credit_provider, installment_plan | شریک اعتباری، طرح داده‌محور (پیش‌پرداخت، اقساط، کارمزد، سقف مبلغ، دسته‌های مجاز) |
| credit_application, installment_schedule | درخواست اعتبار با وضعیت مستقل از سفارش، جدول اقساط ماهانه |

## تسویه و عملیات

| جدول | داده |
|---|---|
| settlement, reconciliation_run | تسویه درگاه/اعتباری با مغایرت |
| shipment, shipment_event, installation | ارسال با رهگیری و رویداد، نصب با سریال و چک‌لیست |
| return_request, return_item | مرجوعی با کنترل اصلاح بدهی نزد شریک (`debtAdjusted`) |
| audit_log, setting | ممیزی قبل/بعد با کاربر و IP، تنظیمات عملیاتی |

## نگاشت به جدول بخش ۱۹ سند

همه موجودیت‌های سند پوشش داده شده‌اند؛ نام برخی جداول کمی متفاوت است
(مثلاً `price_lists/product_prices` در نسخه MVP با `product.priceCash/priceMarket/priceSupplier` + `price_history` پیاده شده است).
جداول `notifications`، `files` (بارگذاری بومی) و `warranties/service_tickets` به فاز بعد موکول شده و در ROADMAP ثبت است.
