import { db } from "./db";

// مرکز اعلان‌ها — قابلیت «اطلاع‌رسانی» دیجی‌کالا/ترب (زنگوله قیمت، وضعیت سفارش، پاسخ چت، امتیازها)

export type NotifType = "ORDER" | "PRICE_DROP" | "STOCK_BACK" | "CHAT" | "LOYALTY" | "WALLET" | "REVIEW" | "SYSTEM";

/** ثبت اعلان برای کاربر — بهترین‌تلاش: خطا جریان اصلی را نمی‌شکند */
export async function notifyUser(
  userId: string,
  type: NotifType,
  title: string,
  body?: string,
  link?: string
): Promise<void> {
  try {
    await db.notification.create({
      data: { userId, type, title, body: body ?? null, link: link ?? null },
    });
  } catch {
    // اعلان نباید عملیات اصلی را مختل کند
  }
}

/** تعداد اعلان‌های خوانده‌نشده کاربر */
export async function unreadCount(userId: string): Promise<number> {
  return db.notification.count({ where: { userId, readAt: null } });
}
