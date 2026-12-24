import { db } from "@/lib/db";
import { ok, ERR_NOT_FOUND } from "@/lib/api";

export const runtime = "nodejs";

/** GET /api/v1/products/{id}/price-history — تاریخچه قیمت (بخش ۱۰ سند) */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await db.product.findFirst({ where: { OR: [{ id }, { sku: id }] } });
  if (!product) return ERR_NOT_FOUND("محصول یافت نشد");

  const sp = new URL(_req.url).searchParams;
  const days = Math.min(365, Math.max(1, Number(sp.get("days") ?? 60)));
  const since = new Date(Date.now() - days * 86400000);

  const rows = await db.priceHistory.findMany({
    where: { productId: product.id, recordedAt: { gte: since }, priceType: { in: ["CASH", "MARKET"] } },
    orderBy: { recordedAt: "asc" },
  });

  const cash = rows.filter((r) => r.priceType === "CASH").map((r) => ({ t: r.recordedAt, amount: r.amount }));
  const market = rows.filter((r) => r.priceType === "MARKET").map((r) => ({ t: r.recordedAt, amount: r.amount }));

  const stats = (arr: { amount: bigint }[]) => {
    if (arr.length === 0) return null;
    const nums = arr.map((a) => Number(a.amount));
    const sorted = [...nums].sort((a, b) => a - b);
    return {
      min: sorted[0],
      max: sorted[sorted.length - 1],
      avg: Math.round(nums.reduce((a, b) => a + b, 0) / nums.length),
      median: sorted[Math.floor(sorted.length / 2)],
    };
  };

  return ok({
    productId: product.id,
    cash,
    market,
    cashStats: stats(cash),
    marketStats: stats(market),
    current: product.priceCash,
    currentMarket: product.priceMarket,
  });
}
