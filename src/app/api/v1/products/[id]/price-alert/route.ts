import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { getSessionUser } from "@/lib/session";
import { parseTomanToIrr, formatToman } from "@/lib/money";

export const runtime = "nodejs";

/**
 * POST /api/v1/products/{id}/price-alert — فعال‌سازی زنگوله قیمت (ترب)
 * body: { targetPriceToman?: number } — بدون هدف: اطلاع از هر کاهش قیمت
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "برای فعال‌سازی هشدار قیمت ابتدا وارد حساب شوید", 401);
  const key = id.trim();
  const product = await db.product.findFirst({ where: { OR: [{ id: key }, { sku: key }] }, select: { id: true, sku: true, nameFa: true, priceCash: true } });
  if (!product) return ERR_NOT_FOUND("محصول یافت نشد");

  const body = await readJson<{ targetPriceToman?: number | string }>(req);
  let targetPrice: bigint | null = null;
  if (body?.targetPriceToman !== undefined && body.targetPriceToman !== null && String(body.targetPriceToman).trim() !== "") {
    try {
      targetPrice = parseTomanToIrr(body.targetPriceToman);
    } catch {
      return err("BAD_TARGET", "قیمت هدف نامعتبر است");
    }
    if (targetPrice >= product.priceCash)
      return err("TARGET_TOO_HIGH", `قیمت هدف باید کمتر از قیمت فعلی (${formatToman(product.priceCash)}) باشد`);
  }

  const alert = await db.priceAlert.upsert({
    where: { productId_userId: { productId: product.id, userId: user.id } },
    create: { productId: product.id, userId: user.id, targetPrice, active: true, lastNotifiedPrice: product.priceCash },
    update: { targetPrice, active: true },
  });
  return ok({
    alert: { id: alert.id, active: alert.active, targetPrice: alert.targetPrice },
    message: targetPrice
      ? `هشدار قیمت فعال شد؛ به‌محض رسیدن به ${formatToman(targetPrice)} خبردار می‌شوید`
      : "هشدار قیمت فعال شد؛ به‌محض هر کاهش قیمت خبردار می‌شوید",
  });
}

/** DELETE — غیرفعال‌سازی هشدار توسط صاحبش */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const key = id.trim();
  const product = await db.product.findFirst({ where: { OR: [{ id: key }, { sku: key }] }, select: { id: true } });
  if (!product) return ERR_NOT_FOUND("محصول یافت نشد");
  await db.priceAlert.updateMany({ where: { productId: product.id, userId: user.id }, data: { active: false } });
  return ok({ message: "هشدار قیمت خاموش شد" });
}
