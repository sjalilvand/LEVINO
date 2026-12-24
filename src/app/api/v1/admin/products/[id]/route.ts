import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { parseTomanToIrr } from "@/lib/money";
import { logAudit } from "@/lib/audit";
import { checkPriceAlerts, checkStockBack } from "@/lib/price-alerts";

export const runtime = "nodejs";

type PatchBody = {
  nameFa?: string; nameLatin?: string; model?: string; gtin?: string;
  brandId?: string; categoryId?: string; supplierId?: string;
  shortDesc?: string; description?: string; packageContents?: string;
  priceCash?: string | number; priceMarket?: string | number; priceSupplier?: string | number;
  status?: string; warrantyMonths?: number; warrantyProvider?: string;
  weightGrams?: number; isHeavy?: boolean; requiresInstall?: boolean; featured?: boolean;
  mainImage?: string; images?: { url: string; alt?: string }[];
  attributes?: { key: string; value: string }[];
  stockAdjust?: { warehouseId: string; qty: number }[];
};

/** GET جزئیات محصول برای ویرایش */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const { id } = await params;
  const p = await db.product.findUnique({
    where: { id },
    include: {
      brand: true, category: { include: { attributes: { orderBy: { order: "asc" } } } },
      attributes: { include: { attribute: true } },
      images: { orderBy: { order: "asc" } },
      supplier: true,
      inventory: { include: { warehouse: true } },
    },
  });
  if (!p) return ERR_NOT_FOUND("محصول یافت نشد");
  if (user.role === "SUPPLIER" && p.supplierId !== user.supplierId) return GUARD_FORBIDDEN();
  return ok({
    product: {
      ...p,
      attributes: p.attributes.map((a) => ({ key: a.attribute.key, name: a.attribute.name, value: a.value, unit: a.attribute.unit, type: a.attribute.type })),
      categoryAttributes: p.category.attributes,
    },
  });
}

/** PATCH /api/v1/admin/products/{id} — ویرایش محصول؛ تغییر قیمت → ثبت در تاریخچه (بخش ۱۰ سند) */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const before = await db.product.findUnique({ where: { id } });
  if (!before) return ERR_NOT_FOUND("محصول یافت نشد");
  if (user.role === "SUPPLIER" && before.supplierId !== user.supplierId) return GUARD_FORBIDDEN();

  const body = await readJson<PatchBody>(req);
  if (!body) return err("BAD_REQUEST", "بدنه درخواست نامعتبر است");

  // کاربر کارخانه نمی‌تواند مستقیماً منتشر کند (بخش ۶ سند)
  const status = body.status && user.role !== "SUPPLIER" ? body.status : undefined;

  const priceCash = body.priceCash !== undefined ? parseTomanToIrr(body.priceCash) : undefined;
  const updated = await db.product.update({
    where: { id },
    data: {
      nameFa: body.nameFa, nameLatin: body.nameLatin, model: body.model, gtin: body.gtin,
      brandId: body.brandId, categoryId: body.categoryId,
      supplierId: user.role === "SUPPLIER" ? undefined : body.supplierId,
      shortDesc: body.shortDesc, description: body.description, packageContents: body.packageContents,
      priceCash,
      priceMarket: body.priceMarket !== undefined ? parseTomanToIrr(body.priceMarket) : undefined,
      priceSupplier: body.priceSupplier !== undefined ? parseTomanToIrr(body.priceSupplier) : undefined,
      status,
      warrantyMonths: body.warrantyMonths, warrantyProvider: body.warrantyProvider,
      weightGrams: body.weightGrams, isHeavy: body.isHeavy, requiresInstall: body.requiresInstall,
      featured: body.featured, mainImage: body.mainImage,
    },
  });

  if (priceCash && priceCash !== before.priceCash) {
    await db.priceHistory.create({
      data: { productId: id, source: "INTERNAL", priceType: "CASH", amount: priceCash },
    });
    // زنگوله قیمت (ترب): اطلاع کاهش قیمت به مشترکین هشدار
    await checkPriceAlerts(id, before.priceCash, priceCash);
  }

  // موجود شدن دوباره کالا: اطلاع به مشترکین هشدار موجودی
  if (status && status === "PUBLISHED" && before.status === "OUT_OF_STOCK") {
    await checkStockBack(id);
  }

  if (body.images) {
    await db.productImage.deleteMany({ where: { productId: id } });
    if (body.images.length) {
      await db.productImage.createMany({
        data: body.images.filter((i) => i.url?.trim()).map((i, idx) => ({
          productId: id, url: i.url.trim(), alt: i.alt, isMain: idx === 0, order: idx,
        })),
      });
    }
  }

  if (body.attributes) {
    const catId = updated.categoryId;
    const attrs = await db.categoryAttribute.findMany({ where: { categoryId: catId } });
    const byKey = new Map(attrs.map((a) => [a.key, a]));
    await db.productAttribute.deleteMany({ where: { productId: id } });
    for (const av of body.attributes) {
      const a = byKey.get(av.key);
      if (a && av.value?.trim()) {
        await db.productAttribute.create({ data: { productId: id, attributeId: a.id, value: av.value.trim() } });
      }
    }
  }

  if (body.stockAdjust?.length) {
    for (const adj of body.stockAdjust) {
      const bal = await db.inventoryBalance.findUnique({
        where: { productId_warehouseId: { productId: id, warehouseId: adj.warehouseId } },
      });
      const newQty = Math.max(0, (bal?.qty ?? 0) + adj.qty);
      if (bal) {
        await db.inventoryBalance.update({ where: { id: bal.id }, data: { qty: newQty } });
      } else {
        await db.inventoryBalance.create({ data: { productId: id, warehouseId: adj.warehouseId, qty: Math.max(0, adj.qty) } });
      }
      await db.stockMovement.create({
        data: { productId: id, warehouseId: adj.warehouseId, qty: adj.qty, type: adj.qty >= 0 ? "RESTOCK" : "DEDUCT", refType: "ADMIN", note: "اصلاح دستی موجودی" },
      });
    }
  }

  await logAudit({
    action: "PRODUCT_UPDATE", entity: "product", entityId: id,
    before: { priceCash: before.priceCash.toString(), status: before.status, nameFa: before.nameFa },
    after: { priceCash: updated.priceCash.toString(), status: updated.status, nameFa: updated.nameFa },
  });
  return ok({ product: { id: updated.id, sku: updated.sku, status: updated.status, priceCash: updated.priceCash } });
}

/** DELETE — غیرفعال‌سازی نرم (سوابق حفظ می‌شوند) */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const p = await db.product.findUnique({ where: { id } });
  if (!p) return ERR_NOT_FOUND("محصول یافت نشد");
  if (user.role === "SUPPLIER" && p.supplierId !== user.supplierId) return GUARD_FORBIDDEN();
  await db.product.update({ where: { id }, data: { status: "INACTIVE" } });
  await logAudit({ action: "PRODUCT_DEACTIVATE", entity: "product", entityId: id, before: { status: p.status }, after: { status: "INACTIVE" } });
  return ok({ done: true });
}
