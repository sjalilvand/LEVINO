import { db } from "./db";

// تنظیمات عملیاتی با مقادیر پیش‌فرض؛ در پنل مدیریت قابل تغییر از جدول Setting

export const DEFAULT_SETTINGS: Record<string, string> = {
  // واحد پول ذخیره‌سازی: ریال (IRR) — نمایش پیش‌فرض: تومان (تصمیم باز کارفرما، بخش ۲۷ سند)
  currency_storage: "IRR",
  currency_display: "TOMAN",

  // ارسال (بخش ۱۶ سند) — مبالغ ریال
  shipping_normal_fee_irr: "890000", // پیک/عادی کالاهای کوچک
  shipping_cargo_base_irr: "3500000", // باربری کالای حجیم
  shipping_cargo_per_extra_item_irr: "1200000",
  shipping_free_threshold_irr: "300000000", // ارسال رایگان از ۳۰ میلیون تومان
  shipping_pickup_fee_irr: "0",

  // سفارش
  order_expiry_hours: "24", // انقضای سفارش پرداخت‌نشده
  order_grace_min_stock: "1",

  // احراز هویت — تا عقد قرارداد سرویس پیامک، کد در پاسخ نمایش داده می‌شود (شبیه‌سازی)
  auth_otp_echo: "1",
};

export async function getSetting(key: string): Promise<string | null> {
  const row = await db.setting.findUnique({ where: { key } });
  return row?.value ?? DEFAULT_SETTINGS[key] ?? null;
}

export async function getBigIntSetting(key: string, fallback = 0n): Promise<bigint> {
  const v = await getSetting(key);
  if (!v) return fallback;
  try {
    return BigInt(v);
  } catch {
    return fallback;
  }
}

export async function getIntSetting(key: string, fallback = 0): Promise<number> {
  const v = await getSetting(key);
  if (!v) return fallback;
  const n = Number(v);
  return isFinite(n) ? n : fallback;
}
