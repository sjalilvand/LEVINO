import { db } from "@/lib/db";
import { ok, err } from "@/lib/api";
import { getSessionUser } from "@/lib/session";
import { MIN_REDEEM_POINTS, POINT_VALUE_IRR, POINTS_PER_ORDER_IRR, REVIEW_POINTS } from "@/lib/loyalty";

export const runtime = "nodejs";

/** GET /api/v1/me/loyalty — امتیاز باشگاه مشتریان + گردش (دیجی‌کلاب) */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const [agg, txs] = await Promise.all([
    db.loyaltyTx.aggregate({ where: { userId: user.id }, _sum: { points: true } }),
    db.loyaltyTx.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return ok({
    balance: agg._sum.points ?? 0,
    rules: {
      pointsPerOrderToman: Number(POINTS_PER_ORDER_IRR / 10n), // هر ۵۰ هزار تومان = ۱ امتیاز
      reviewPoints: REVIEW_POINTS,
      minRedeem: MIN_REDEEM_POINTS,
      pointValueToman: Number(POINT_VALUE_IRR / 10n),
    },
    txs,
  });
}
