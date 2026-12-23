import { db } from "@/lib/db";
import { ok, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/reports/summary — خلاصه داشبورد (بخش ۱۷ سند) */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();

  const sinceDay = new Date();
  sinceDay.setHours(0, 0, 0, 0);
  const sinceMonth = new Date(Date.now() - 30 * 86400000);

  const [ordersByStatus, totalOrders, verifiedPayments, verifiedToday, verifiedMonth, topProducts, lowStock, creditFunnel, pendingReturns, pendingImports] = await Promise.all([
    db.order.groupBy({ by: ["status"], _count: true }),
    db.order.count(),
    db.payment.findMany({ where: { status: "VERIFIED" }, select: { amount: true } }),
    db.payment.findMany({ where: { status: "VERIFIED", verifiedAt: { gte: sinceDay } }, select: { amount: true } }),
    db.payment.findMany({ where: { status: "VERIFIED", verifiedAt: { gte: sinceMonth } }, select: { amount: true } }),
    db.orderItem.groupBy({ by: ["productId", "nameFa", "sku"], _sum: { lineTotal: true, qty: true }, orderBy: { _sum: { lineTotal: "desc" } }, take: 8 }),
    db.inventoryBalance.findMany({ where: { warehouse: { isCentral: true } }, include: { product: { select: { nameFa: true, sku: true } } } }),
    db.creditApplication.groupBy({ by: ["status"], _count: true }),
    db.returnRequest.count({ where: { status: { in: ["REQUESTED", "UNDER_REVIEW", "APPROVED", "RECEIVED"] } } }),
    db.importJob.count({ where: { mode: "DRY_RUN", status: "DONE" } }),
  ]);

  const sum = (rows: { amount: bigint }[]) => rows.reduce((a, b) => a + b.amount, 0n);

  return ok({
    orders: {
      byStatus: ordersByStatus.map((g) => ({ status: g.status, count: g._count })),
      total: totalOrders,
    },
    revenue: {
      total: sum(verifiedPayments),
      today: sum(verifiedToday),
      month: sum(verifiedMonth),
    },
    topProducts: topProducts.map((g) => ({
      name: g.nameFa, sku: g.sku, revenue: g._sum.lineTotal ?? 0n, qty: g._sum.qty ?? 0,
    })),
    lowStock: lowStock
      .filter((b) => b.qty - b.reserved <= 3)
      .slice(0, 10)
      .map((b) => ({ sku: b.product.sku, name: b.product.nameFa, available: b.qty - b.reserved })),
    creditFunnel: creditFunnel.map((g) => ({ status: g.status, count: g._count })),
    pendingReturns,
    pendingImports,
  });
}
