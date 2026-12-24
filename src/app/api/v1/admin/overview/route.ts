import { db } from "@/lib/db";
import { ok } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { walletBalance } from "@/lib/wallet";

export const runtime = "nodejs";

/** GET /api/v1/admin/overview — شمارنده‌های قابلیت‌های جدید برای داشبورد */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const [pendingReviews, unreadChatThreads, activePriceAlerts, openReturns] = await Promise.all([
    db.review.count({ where: { status: "PENDING" } }),
    db.chatThread.aggregate({ where: { status: "OPEN" }, _sum: { unreadForStaff: true } }),
    db.priceAlert.count({ where: { active: true } }),
    db.returnRequest.count({ where: { status: { in: ["REQUESTED", "UNDER_REVIEW"] } } }),
  ]);
  const wallets = await db.$queryRaw<{ total: string }[]>`SELECT COALESCE(SUM(amount),0) as total FROM WalletTx`;
  const loyalty = await db.$queryRaw<{ total: string }[]>`SELECT COALESCE(SUM(points),0) as total FROM LoyaltyTx`;

  return ok({
    pendingReviews,
    unreadChatThreads: unreadChatThreads._sum.unreadForStaff ?? 0,
    activePriceAlerts,
    openReturns,
    walletTotal: Number(wallets[0]?.total ?? 0),
    loyaltyIssued: Number(loyalty[0]?.total ?? 0),
  });
}
