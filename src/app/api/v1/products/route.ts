import { db } from "@/lib/db";
import { ok } from "@/lib/api";
import { normalizeFa } from "@/lib/persian";

export const runtime = "nodejs";

/** GET /api/v1/products — فهرست، جست‌وجو و فیلتر محصولات منتشرشده */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = sp.get("q")?.trim() ?? "";
  const categorySlug = sp.get("category") ?? "";
  const brandIds = sp.getAll("brand").filter(Boolean);
  const minToman = sp.get("min");
  const maxToman = sp.get("max");
  const heavyOnly = sp.get("heavy") === "1";
  const inStockOnly = sp.get("instock") === "1";
  const sort = sp.get("sort") ?? "newest";
  const page = Math.max(1, Number(sp.get("page") ?? 1));
  const pageSize = Math.min(48, Math.max(1, Number(sp.get("pageSize") ?? 12)));

  const where: Record<string, unknown> = { status: "PUBLISHED" };

  if (q) {
    const nq = normalizeFa(q);
    const variants = [...new Set([q, nq, nq.replace(/ی/g, "ي").replace(/ک/g, "ك")])].filter(Boolean);
    where.OR = variants.flatMap((v) => [
      { nameFa: { contains: v } },
      { nameLatin: { contains: v } },
      { shortDesc: { contains: v } },
    ]);
  }

  if (categorySlug) {
    const cat = await db.category.findUnique({ where: { slug: categorySlug }, include: { attributes: true } });
    if (cat) {
      const children = await db.category.findMany({ where: { parentId: cat.id } });
      where.categoryId = { in: [cat.id, ...children.map((c) => c.id)] };
    }
  }

  if (brandIds.length > 0) where.brandId = { in: brandIds };
  if (minToman || maxToman) {
    where.priceCash = {};
    if (minToman) (where.priceCash as Record<string, unknown>).gte = BigInt(Math.round(Number(minToman) * 10));
    if (maxToman) (where.priceCash as Record<string, unknown>).lte = BigInt(Math.round(Number(maxToman) * 10));
  }
  if (heavyOnly) where.isHeavy = true;

  // فیلتر ویژگی پویا: ?attr.size_inch=55
  const attrFilters: [string, string][] = [];
  for (const [k, v] of sp.entries()) {
    if (k.startsWith("attr.") && v) attrFilters.push([k.slice(5), v]);
  }
  if (attrFilters.length > 0) {
    const groups = await Promise.all(
      attrFilters.map(async ([key, value]) => {
        const rows = await db.productAttribute.findMany({
          where: { attribute: { key }, value: { contains: value } },
          select: { productId: true },
        });
        return rows.map((r) => r.productId);
      })
    );
    if (groups.length > 0) {
      const intersect = groups.reduce((a, b) => a.filter((x) => b.includes(x)));
      where.id = { in: intersect.length > 0 ? intersect : ["none"] };
    }
  }

  const orderBy =
    sort === "price_asc" ? { priceCash: "asc" as const }
    : sort === "price_desc" ? { priceCash: "desc" as const }
    : { createdAt: "desc" as const };

  const [total, products] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { brand: true, category: true, inventory: true },
    }),
  ]);

  const items = products
    .filter((p) => !inStockOnly || p.inventory.reduce((a, b) => a + b.qty - b.reserved, 0) > 0)
    .map((p) => ({
      id: p.id,
      sku: p.sku,
      nameFa: p.nameFa,
      shortDesc: p.shortDesc,
      priceCash: p.priceCash,
      priceMarket: p.priceMarket,
      mainImage: p.mainImage,
      isHeavy: p.isHeavy,
      requiresInstall: p.requiresInstall,
      warrantyMonths: p.warrantyMonths,
      brand: { id: p.brand.id, name: p.brand.name },
      category: { slug: p.category.slug, name: p.category.name },
      available: p.inventory.reduce((a, b) => a + Math.max(0, b.qty - b.reserved), 0),
    }));

  return ok({ items, total, page, pageSize });
}
