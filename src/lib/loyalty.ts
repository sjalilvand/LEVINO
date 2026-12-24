import { db } from "./db";
import { randomBytes } from "crypto";
import { notifyUser } from "./notify";

// باشگاه مشتریان (دیجی‌کلاب) — کسب امتیاز از خرید و نظر تأییدشده، تبدیل امتیاز به کد تخفیف
// نرخ‌ها: هر ۵۰٬۰۰۰ تومان خرید موفق = ۱ امتیاز | هر نظر تأییدشده = ۲۰ امتیاز
// مصرف: هر ۱ امتیاز = کد تخفیف ۱٬۰۰۰ تومانی (۱۰٬۰۰۰ ریال) با حداقل ۱۰۰ امتیاز

export const POINTS_PER_ORDER_IRR = 500_000n; // هر ۵۰ هزار تومان
export const REVIEW_POINTS = 20;
export const MIN_REDEEM_POINTS = 100;
export const POINT_VALUE_IRR = 10_000n; // ارزش هر امتیاز (ریال)

/** امتیاز حاصل از مبلغ سفارش */
export function pointsForOrderAmount(totalIrr: bigint): number {
  if (totalIrr <= 0n) return 0;
  return Number(totalIrr / POINTS_PER_ORDER_IRR);
}

/** ثبت امتیاز خرید — یک‌بار برای هر سفارش (idempotent با refId) */
export async function awardLoyaltyForOrder(orderId: string, userId: string, totalIrr: bigint): Promise<number> {
  const pts = pointsForOrderAmount(totalIrr);
  if (pts <= 0) return 0;
  const existing = await db.loyaltyTx.findFirst({ where: { reason: "ORDER", refType: "ORDER", refId: orderId } });
  if (existing) return 0;
  await db.loyaltyTx.create({
    data: { userId, points: pts, reason: "ORDER", refType: "ORDER", refId: orderId, note: "امتیاز خرید موفق" },
  });
  await notifyUser(userId, "LOYALTY", `${pts} امتیاز باشگاه مشتریان گرفتی!`, "امتیاز خرید موفق ثبت شد؛ در حساب کاربری قابل مصرف است.", "/account/loyalty");
  return pts;
}

/** امتیاز نظر تأییدشده — فقط یک‌بار برای هر نظر (با awardedPoints کنترل می‌شود) */
export async function awardLoyaltyForReview(reviewId: string, userId: string): Promise<number> {
  const review = await db.review.findUnique({ where: { id: reviewId } });
  if (!review || review.awardedPoints > 0) return 0;
  await db.review.update({ where: { id: reviewId }, data: { awardedPoints: REVIEW_POINTS } });
  await db.loyaltyTx.create({
    data: { userId, points: REVIEW_POINTS, reason: "REVIEW", refType: "REVIEW", refId: reviewId, note: "ثبت نظر تأییدشده" },
  });
  await notifyUser(userId, "LOYALTY", `${REVIEW_POINTS} امتیاز بابت ثبت نظر!`, "نظر شما تأیید شد و امتیاز آن در باشگاه مشتریان ثبت شد.", "/account/loyalty");
  return REVIEW_POINTS;
}

/** تبدیل امتیاز به کد تخفیف شخصی (تک‌مصرف، ۳۰ روز اعتبار) */
export async function redeemPoints(userId: string, points: number): Promise<{ code: string; valueIrr: bigint }> {
  if (!Number.isInteger(points) || points < MIN_REDEEM_POINTS)
    throw new Error(`حداقل ${MIN_REDEEM_POINTS} امتیاز برای تبدیل لازم است`);
  const agg = await db.loyaltyTx.aggregate({ where: { userId }, _sum: { points: true } });
  const balance = agg._sum.points ?? 0;
  if (balance < points) throw new Error("امتیاز کافی ندارید");

  const valueIrr = BigInt(points) * POINT_VALUE_IRR;
  let code = "";
  for (let i = 0; i < 5; i++) {
    const candidate = "LOY-" + randomBytes(4).toString("hex").toUpperCase();
    const dup = await db.coupon.findUnique({ where: { code: candidate } });
    if (!dup) { code = candidate; break; }
  }
  if (!code) throw new Error("ساخت کد ناموفق بود؛ دوباره تلاش کنید");

  await db.$transaction([
    db.coupon.create({
      data: {
        code,
        type: "AMOUNT",
        value: Number(valueIrr),
        minCart: valueIrr,
        expiresAt: new Date(Date.now() + 30 * 86400000),
        usageLimit: 1,
        userId,
        source: "LOYALTY",
      },
    }),
    db.loyaltyTx.create({
      data: { userId, points: -points, reason: "REDEEM", refType: "COUPON", refId: code, note: "تبدیل امتیاز به کد تخفیف" },
    }),
  ]);
  await notifyUser(userId, "LOYALTY", "کد تخفیف امتیازها آماده است", `کد ${code} با ۳۰ روز اعتبار ساخته شد.`, "/account/loyalty");
  return { code, valueIrr };
}
