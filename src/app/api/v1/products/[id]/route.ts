import { db } from "@/lib/db";
import { ok, ERR_NOT_FOUND } from "@/lib/api";
import { digitsToLatin } from "@/lib/money";

export const runtime = "nodejs";

/** GET /api/v1/products/{id} — جزئیات محصول با ویژگی‌های پویا و طرح‌های اقساط فعال */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const key = digitsToLatin(id.trim());
  const product = await db.product.findFirst({
    where: { OR: [{ id: key }, { sku: key }] },
    include: {
      brand: true,
      category: { include: { parent: true, attributes: { orderBy: { order: "asc" } } } },
      supplier: { select: { id: true, name: true, code: true } },
      attributes: { include: { attribute: true } },
      images: { orderBy: { order: "asc" } },
      documents: true,
      inventory: { include: { warehouse: true } },
    },
  });
  if (!product) return ERR_NOT_FOUND("محصول یافت نشد");

  const available = product.inventory.reduce((a, b) => a + Math.max(0, b.qty - b.reserved), 0);

  // طرح‌های اقساط مجاز برای این مبلغ و دسته (بخش ۱۳-۲ سند)
  const providers = await db.creditProvider.findMany({
    where: { active: true },
    include: { plans: { where: { active: true }, orderBy: { priority: "desc" } } },
  });
  const eligiblePlans = providers.flatMap((prov) =>
    prov.plans
      .filter((plan) => {
        if (product.priceCash < plan.minAmount || product.priceCash > plan.maxAmount) return false;
        if (!plan.categoryIds) return true;
        try {
          const ids = JSON.parse(plan.categoryIds) as string[];
          return ids.length === 0 || ids.includes(product.categoryId);
        } catch {
          return true;
        }
      })
      .map((plan) => ({
        id: plan.id,
        title: plan.title,
        providerCode: prov.code,
        providerName: prov.name,
        downPaymentPercent: plan.downPaymentPercent,
        monthsOptions: JSON.parse(plan.monthsOptions || "[]") as number[],
        feePercent: plan.feePercent,
        serviceFee: plan.serviceFee,
      }))
  );

  return ok({
    id: product.id,
    sku: product.sku,
    nameFa: product.nameFa,
    nameLatin: product.nameLatin,
    shortDesc: product.shortDesc,
    description: product.description,
    packageContents: product.packageContents,
    priceCash: product.priceCash,
    priceMarket: product.priceMarket,
    priceSupplier: undefined, // قیمت تأمین‌کننده برای مشتری نمایش داده نمی‌شود (بخش ۹-۱ سند)
    status: product.status,
    warrantyMonths: product.warrantyMonths,
    warrantyProvider: product.warrantyProvider,
    isHeavy: product.isHeavy,
    requiresInstall: product.requiresInstall,
    mainImage: product.mainImage,
    images: product.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt })),
    documents: product.documents.map((d) => ({ id: d.id, title: d.title, url: d.url, type: d.type })),
    brand: { id: product.brand.id, name: product.brand.name, nameLatin: product.brand.nameLatin },
    category: { slug: product.category.slug, name: product.category.name, parent: product.category.parent ? { slug: product.category.parent.slug, name: product.category.parent.name } : null },
    supplier: product.supplier ? { name: product.supplier.name } : null,
    attributes: product.attributes
      .filter((a) => a.attribute)
      .map((a) => ({ key: a.attribute.key, name: a.attribute.name, value: a.value, type: a.attribute.type, unit: a.attribute.unit })),
    available,
    plans: eligiblePlans,
  });
}
