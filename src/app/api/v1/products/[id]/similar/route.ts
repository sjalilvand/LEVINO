import { db } from "@/lib/db";
import { ok, ERR_NOT_FOUND } from "@/lib/api";

export const runtime = "nodejs";

/** GET /api/v1/products/{id}/similar — کالاهای مشابه (همان دسته — ترب) */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const key = id.trim();
  const product = await db.product.findFirst({
    where: { OR: [{ id: key }, { sku: key }] },
    select: { id: true, categoryId: true },
  });
  if (!product) return ERR_NOT_FOUND("محصول یافت نشد");

  const similar = await db.product.findMany({
    where: { categoryId: product.categoryId, status: "PUBLISHED", id: { not: product.id } },
    include: { brand: { select: { name: true } }, inventory: true },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    take: 8,
  });

  return ok({
    items: similar.map((p) => ({
      id: p.id,
      sku: p.sku,
      nameFa: p.nameFa,
      shortDesc: p.shortDesc,
      priceCash: p.priceCash,
      priceMarket: p.priceMarket,
      mainImage: p.mainImage,
      warrantyMonths: p.warrantyMonths,
      isHeavy: p.isHeavy,
      brand: { name: p.brand.name },
      available: p.inventory.reduce((a, b) => a + Math.max(0, b.qty - b.reserved), 0),
    })),
  });
}
