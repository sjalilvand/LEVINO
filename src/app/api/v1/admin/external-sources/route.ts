import { db } from "@/lib/db";
import { ok, err, ERR_NOT_FOUND, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** GET — فهرست منابع بیرونی (بخش ۹ سند) */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const sources = await db.externalSource.findMany({
    orderBy: { createdAt: "asc" },
    include: { records: { orderBy: { fetchedAt: "desc" }, take: 5 } },
  });
  return ok({ sources });
}

/**
 * POST /api/v1/admin/external-sources/{id}/sync — همگام‌سازی منبع مجاز
 * طبق سند: اتصال واقعی به منابع بیرونی منوط به قرارداد و مجوز همان ارائه‌دهنده است.
 * برای منابع دارای فید توافق‌شده (type=FEED)، فید JSON با ساختار [{sku, price, stock}] دریافت می‌شود.
 * خزش بدون مجوز انجام نمی‌شود.
 */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const { id } = await (async () => ({ id: new URL(req.url).searchParams.get("id") }))();
  if (!id) return err("BAD_REQUEST", "شناسه منبع الزامی است");
  const source = await db.externalSource.findUnique({ where: { id } });
  if (!source) return ERR_NOT_FOUND("منبع یافت نشد");

  if (source.status === "PENDING_CONTRACT" || !source.baseUrl) {
    await logAudit({ action: "EXTERNAL_SYNC_BLOCKED", entity: "external_source", entityId: id, after: { reason: "PENDING_CONTRACT" } });
    return err("CONTRACT_REQUIRED", "این منبع هنوز قرارداد/دسترسی تأییدشده ندارد؛ همگام‌سازی مسدود است (بخش ۹ سند)", 409);
  }
  if (source.type !== "FEED") {
    return err("NOT_SUPPORTED", "در این نسخه فقط فید توافق‌شده (FEED) پشتیبانی می‌شود؛ سایر اتصال‌ها نیازمند آداپتور اختصاصی است", 409);
  }

  await db.externalSource.update({ where: { id }, data: { lastSyncAt: new Date() } });
  try {
    const res = await fetch(source.baseUrl, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { sku?: string; externalId?: string; price?: number; url?: string }[];
    if (!Array.isArray(data)) throw new Error("ساختار فید معتبر نیست");
    let matched = 0;
    for (const item of data.slice(0, 200)) {
      const product = item.sku ? await db.product.findUnique({ where: { sku: item.sku } }) : null;
      await db.externalRecord.create({
        data: {
          sourceId: source.id,
          externalId: String(item.externalId ?? item.sku ?? ""),
          url: item.url,
          productId: product?.id,
          matched: !!product,
          matchScore: product ? 100 : null,
          payload: JSON.stringify(item),
        },
      });
      if (product && typeof item.price === "number" && item.price > 0) {
        await db.priceHistory.create({
          data: {
            productId: product.id, source: source.name.slice(0, 20), priceType: "MARKET",
            amount: BigInt(Math.round(item.price * 10)),
          },
        });
        matched++;
      }
    }
    await db.externalSource.update({ where: { id }, data: { status: "CONNECTED", lastSuccessAt: new Date() } });
    await logAudit({ action: "EXTERNAL_SYNC", entity: "external_source", entityId: id, after: { items: data.length, matched } });
    return ok({ synced: data.length, matched });
  } catch (e) {
    await db.externalSource.update({
      where: { id },
      data: { status: "ERROR", note: `خطای آخرین همگام‌سازی: ${(e as Error).message}` },
    });
    await logAudit({ action: "EXTERNAL_SYNC_ERROR", entity: "external_source", entityId: id, after: { error: (e as Error).message } });
    return err("SYNC_FAILED", `همگام‌سازی ناموفق بود: ${(e as Error).message}`, 502);
  }
}
