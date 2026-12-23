import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { parseTomanToIrr } from "@/lib/money";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

type ProductBody = {
  sku?: string; nameFa?: string; nameLatin?: string; model?: string; gtin?: string;
  brandId?: string; categoryId?: string; supplierId?: string;
  shortDesc?: string; description?: string; packageContents?: string;
  priceCash?: string | number; priceMarket?: string | number; priceSupplier?: string | number;
  status?: string; warrantyMonths?: number; warrantyProvider?: string;
  weightGrams?: number; isHeavy?: boolean; requiresInstall?: boolean; featured?: boolean;
  mainImage?: string; images?: { url: string; alt?: string }[];
  attributes?: { key: string; value: string }[];
};

/** GET /api/v1/admin/products — فهرست محصولات برای پنل (با محدودیت دامنه‌ای کارخانه) */
export async function GET(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const sp = new URL(req.url).searchParams;
  const q = sp.get("q")?.trim();
  const status = sp.get("status");
  const categoryId = sp.get("categoryId");
  const page = Math.max(1, Number(sp.get("page") ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(sp.get("pageSize") ?? 20)));

  const where: Record<string, unknown> = {};
  if (user.role === "SUPPLIER" && user.supplierId) where.supplierId = user.supplierId;
  if (q) where.OR = [{ nameFa: { contains: q } }, { sku: { contains: q } }, { nameLatin: { contains: q } }];
  if (status) where.status = status;
  if (categoryId) {
    const children = await db.category.findMany({ where: { parentId: categoryId } });
    where.categoryId = { in: [categoryId, ...children.map((c) => c.id)] };
  }

  const [total, products] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { brand: true, category: true, supplier: true, inventory: true },
    }),
  ]);

  return ok({
    total, page, pageSize,
    items: products.map((p) => ({
      id: p.id, sku: p.sku, nameFa: p.nameFa, status: p.status,
      priceCash: p.priceCash, priceMarket: p.priceMarket, priceSupplier: p.priceSupplier,
      mainImage: p.mainImage, isHeavy: p.isHeavy, featured: p.featured,
      brand: p.brand.name, category: p.category.name, supplier: p.supplier?.name,
      available: p.inventory.reduce((a, b) => a + b.qty - b.reserved, 0),
      updatedAt: p.updatedAt,
    })),
  });
}

/** POST /api/v1/admin/products — ایجاد محصول (کارخانه → وضعیت «بررسی»، مدیر کاتالوگ → تأیید انتشار) */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const body = await readJson<ProductBody>(req);
  if (!body?.sku?.trim() || !body?.nameFa?.trim() || !body?.brandId || !body?.categoryId) {
    return err("BAD_REQUEST", "SKU، نام، برند و دسته الزامی است");
  }
  const dup = await db.product.findUnique({ where: { sku: body.sku.trim() } });
  if (dup) return err("DUPLICATE_SKU", "این SKU قبلاً ثبت شده است", 409);

  const priceCash = parseTomanToIrr(body.priceCash ?? "0");
  if (priceCash <= 0n) return err("BAD_PRICE", "قیمت فروش باید بزرگ‌تر از صفر باشد");

  const isSupplier = user.role === "SUPPLIER";
  const product = await db.product.create({
    data: {
      sku: body.sku.trim(),
      nameFa: body.nameFa.trim(),
      nameLatin: body.nameLatin,
      model: body.model,
      gtin: body.gtin,
      brandId: body.brandId,
      categoryId: body.categoryId,
      supplierId: isSupplier ? (user.supplierId ?? null) : (body.supplierId ?? null),
      shortDesc: body.shortDesc,
      description: body.description,
      packageContents: body.packageContents,
      priceCash,
      priceMarket: body.priceMarket ? parseTomanToIrr(body.priceMarket) : null,
      priceSupplier: body.priceSupplier ? parseTomanToIrr(body.priceSupplier) : null,
      status: isSupplier ? "REVIEW" : (body.status ?? "DRAFT"),
      warrantyMonths: body.warrantyMonths,
      warrantyProvider: body.warrantyProvider,
      weightGrams: body.weightGrams,
      isHeavy: !!body.isHeavy,
      requiresInstall: !!body.requiresInstall,
      featured: !!body.featured,
      mainImage: body.mainImage ?? body.images?.[0]?.url ?? null,
    },
  });

  if (body.images?.length) {
    await db.productImage.createMany({
      data: body.images.filter((i) => i.url?.trim()).map((i, idx) => ({
        productId: product.id, url: i.url.trim(), alt: i.alt, isMain: idx === 0, order: idx,
      })),
    });
  }
  if (body.attributes?.length) {
    const attrs = await db.categoryAttribute.findMany({ where: { categoryId: body.categoryId } });
    const byKey = new Map(attrs.map((a) => [a.key, a]));
    for (const av of body.attributes) {
      const a = byKey.get(av.key);
      if (a && av.value?.trim()) {
        await db.productAttribute.create({ data: { productId: product.id, attributeId: a.id, value: av.value.trim() } });
      }
    }
  }
  await db.priceHistory.create({
    data: { productId: product.id, source: "INTERNAL", priceType: "CASH", amount: priceCash },
  });
  await logAudit({ action: "PRODUCT_CREATE", entity: "product", entityId: product.id, after: { sku: product.sku, priceCash: priceCash.toString() } });
  return ok({ product: { id: product.id, sku: product.sku, status: product.status } });
}
