import { db } from "@/lib/db";
import { ok, err } from "@/lib/api";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";

/** GET /api/v1/me/price-alerts — هشدارهای قیمت فعال کاربر */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const alerts = await db.priceAlert.findMany({
    where: { userId: user.id },
    include: { product: { select: { id: true, sku: true, nameFa: true, priceCash: true, status: true, mainImage: true } } },
    orderBy: { createdAt: "desc" },
  });
  return ok({
    alerts: alerts.map((a) => ({
      id: a.id,
      active: a.active,
      targetPrice: a.targetPrice,
      lastNotifiedPrice: a.lastNotifiedPrice,
      createdAt: a.createdAt,
      product: { id: a.product.id, sku: a.product.sku, nameFa: a.product.nameFa, priceCash: a.product.priceCash, status: a.product.status, mainImage: a.product.mainImage },
    })),
  });
}
