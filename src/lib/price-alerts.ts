import { db } from "./db";
import { formatToman } from "./money";
import { notifyUser } from "./notify";

// هشدار قیمت (زنگوله ترب) — اطلاع‌رسانی کاهش قیمت و موجود شدن کالا

/**
 * فراخوان پس از تغییر قیمت نقدی محصول.
 * اعلان فقط وقتی ارسال می‌شود که قیمت جدید از آخرین قیمتِ اعلان‌شده هم کمتر باشد
 * و به هدف تعیین‌شده کاربر رسیده باشد (یا کاربر هدفی تعیین نکرده باشد).
 */
export async function checkPriceAlerts(productId: string, oldPrice: bigint, newPrice: bigint): Promise<void> {
  if (newPrice >= oldPrice) return;
  const alerts = await db.priceAlert.findMany({
    where: { productId, active: true },
    include: { product: { select: { sku: true, nameFa: true } } },
  });
  for (const a of alerts) {
    if (a.targetPrice !== null && newPrice > a.targetPrice) continue;
    if (a.lastNotifiedPrice !== null && newPrice >= a.lastNotifiedPrice) continue;
    await db.priceAlert.update({
      where: { id: a.id },
      data: { lastNotifiedPrice: newPrice },
    });
    await notifyUser(
      a.userId,
      "PRICE_DROP",
      `قیمت «${a.product.nameFa}» کاهش یافت!`,
      `از ${formatToman(oldPrice)} به ${formatToman(newPrice)} رسید${a.targetPrice ? " و به قیمت هدف شما رسید" : ""}.`,
      `/products/${a.product.sku}`
    );
  }
}

/** فراخوان پس از موجود شدن دوباره کالا (OUT_OF_STOCK → PUBLISHED) */
export async function checkStockBack(productId: string): Promise<void> {
  const alerts = await db.priceAlert.findMany({
    where: { productId, active: true },
    include: { product: { select: { sku: true, nameFa: true } } },
  });
  for (const a of alerts) {
    await notifyUser(
      a.userId,
      "STOCK_BACK",
      `«${a.product.nameFa}» دوباره موجود شد!`,
      "همین حالا سفارش دهید تا از موجودی فعلی جا نمانید.",
      `/products/${a.product.sku}`
    );
  }
}
