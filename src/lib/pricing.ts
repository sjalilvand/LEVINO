import { db } from "./db";
import { getBigIntSetting } from "./config";

export type QuoteItemInput = { productId: string; qty: number };
export type ShippingMethod = "NORMAL" | "CARGO" | "PICKUP";

export type QuoteResult = {
  items: {
    productId: string;
    sku: string;
    nameFa: string;
    unitPrice: bigint;
    qty: number;
    lineTotal: bigint;
    isHeavy: boolean;
    available: number;
  }[];
  subtotal: bigint;
  discount: bigint;
  discountReason?: string;
  shipping: bigint;
  total: bigint;
  couponCode?: string;
  couponError?: string;
  heavyCount: number;
  shippingMethod: ShippingMethod;
  issues: string[]; // هشدار موجودی/قیمت برای کنترل پیش از نهایی‌سازی
};

/** اعتبارسنجی کد تخفیف (بخش ۱۲ سند) — کدهای شخصی (امتیاز باشگاه مشتریان) فقط برای صاحبش معتبر است */
export async function evalCoupon(code: string | undefined | null, subtotal: bigint, userId?: string | null) {
  if (!code) return { discount: 0n, couponCode: undefined, couponError: undefined };
  const c = await db.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
  const now = new Date();
  if (!c || !c.active) return { discount: 0n, couponCode: code, couponError: "کد تخفیف معتبر نیست" };
  if (c.userId && !userId) return { discount: 0n, couponCode: code, couponError: "این کد تخفیف شخصی است؛ برای استفاده وارد حساب صاحب کد شوید" };
  if (c.userId && c.userId !== userId) return { discount: 0n, couponCode: code, couponError: "این کد تخفیف شخصی است و متعلق به شما نیست" };
  if (c.startsAt > now) return { discount: 0n, couponCode: code, couponError: "کد تخفیف هنوز فعال نشده است" };
  if (c.expiresAt && c.expiresAt < now) return { discount: 0n, couponCode: code, couponError: "کد تخفیف منقضی شده است" };
  if (c.usageLimit !== null && c.usedCount >= c.usageLimit)
    return { discount: 0n, couponCode: code, couponError: "سقف مصرف کد تخفیف تکمیل شده است" };
  if (subtotal < c.minCart)
    return { discount: 0n, couponCode: code, couponError: "مبلغ سبد برای این کد کافی نیست" };
  let d = c.type === "PERCENT" ? (subtotal * BigInt(c.value)) / 100n : BigInt(c.value);
  if (c.maxDiscount && d > c.maxDiscount) d = c.maxDiscount;
  if (d > subtotal) d = subtotal;
  return { discount: d, couponCode: c.code, couponError: undefined };
}

/**
 * ساخت پیش‌فاکتور (checkout/quote — بخش ۱۲ و ۲۰ سند).
 * قیمت و موجودی پیش از نهایی‌سازی سفارش دوباره کنترل می‌شود.
 */
export async function buildQuote(
  items: QuoteItemInput[],
  opts: { couponCode?: string; shippingMethod?: ShippingMethod; userId?: string | null } = {}
): Promise<QuoteResult> {
  const issues: string[] = [];
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await db.product.findMany({
    where: { id: { in: ids } },
    include: { inventory: { include: { warehouse: true } } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines: QuoteResult["items"] = [];
  for (const it of items) {
    const p = byId.get(it.productId);
    if (!p) { issues.push("یکی از کالاها حذف شده است"); continue; }
    if (p.status !== "PUBLISHED") issues.push(`کالای «${p.nameFa}» در وضعیت قابل فروش نیست`);
    const available = p.inventory.reduce((a, b) => a + Math.max(0, b.qty - b.reserved), 0);
    if (available < it.qty) issues.push(`موجودی «${p.nameFa}» کافی نیست (موجودی: ${available})`);
    lines.push({
      productId: p.id,
      sku: p.sku,
      nameFa: p.nameFa,
      unitPrice: p.priceCash,
      qty: it.qty,
      lineTotal: p.priceCash * BigInt(Math.max(1, it.qty)),
      isHeavy: p.isHeavy,
      available,
    });
  }

  const subtotal = lines.reduce((a, b) => a + b.lineTotal, 0n);
  const coupon = await evalCoupon(opts.couponCode, subtotal, opts.userId);
  const heavyCount = lines.filter((l) => l.isHeavy).reduce((a, b) => a + b.qty, 0);

  let shippingMethod: ShippingMethod = opts.shippingMethod ?? (heavyCount > 0 ? "CARGO" : "NORMAL");
  let shipping = 0n;
  const freeThreshold = await getBigIntSetting("shipping_free_threshold_irr", 300000000n);
  if (shippingMethod === "PICKUP") {
    shipping = 0n;
  } else if (subtotal >= freeThreshold && heavyCount === 0) {
    shipping = 0n; // ارسال رایگان منطقه‌ای
  } else if (shippingMethod === "CARGO") {
    const base = await getBigIntSetting("shipping_cargo_base_irr", 3500000n);
    const perExtra = await getBigIntSetting("shipping_cargo_per_extra_item_irr", 1200000n);
    shipping = base + BigInt(Math.max(0, heavyCount - 1)) * perExtra;
  } else {
    shipping = await getBigIntSetting("shipping_normal_fee_irr", 890000n);
  }

  const total = subtotal > 0n ? subtotal - coupon.discount + shipping : 0n;
  return {
    items: lines,
    subtotal,
    discount: coupon.discount,
    discountReason: coupon.couponError,
    shipping,
    total,
    couponCode: coupon.couponCode,
    couponError: coupon.couponError,
    heavyCount,
    shippingMethod,
    issues,
  };
}
