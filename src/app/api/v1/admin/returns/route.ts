import { db } from "@/lib/db";
import { ok, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** GET /api/v1/admin/returns — فهرست درخواست‌های مرجوعی */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const returns = await db.returnRequest.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      order: { select: { code: true, method: true, status: true, total: true } },
      items: true,
    },
  });
  // اقلام سفارش برای نمایش نام کالاها
  const itemIds = returns.flatMap((r) => r.items.map((i) => i.orderItemId));
  const orderItems = await db.orderItem.findMany({ where: { id: { in: itemIds } }, select: { id: true, nameFa: true, sku: true, unitPrice: true } });
  const oiMap = new Map(orderItems.map((o) => [o.id, o]));

  return ok({
    returns: returns.map((r) => ({
      ...r,
      items: r.items.map((i) => ({
        id: i.id, qty: i.qty, orderItemId: i.orderItemId,
        nameFa: oiMap.get(i.orderItemId)?.nameFa, sku: oiMap.get(i.orderItemId)?.sku, unitPrice: oiMap.get(i.orderItemId)?.unitPrice,
      })),
    })),
  });
}

/** PATCH — تصمیم بررسی: {id, decision: approve|reject|received|closed} (بخش ۲۳-۴ سند) */
export async function PATCH(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const { readJson, err } = await import("@/lib/api");
  const body = await readJson<{ id?: string; decision?: string; note?: string }>(req);
  if (!body?.id || !["approve", "reject", "received", "closed"].includes(body.decision ?? "")) {
    return err("BAD_REQUEST", "شناسه و تصمیم الزامی است");
  }
  const rr = await db.returnRequest.findUnique({ where: { id: body.id }, include: { order: true } });
  if (!rr) return err("NOT_FOUND", "درخواست مرجوعی یافت نشد", 404);

  const map: Record<string, string> = { approve: "APPROVED", reject: "REJECTED", received: "RECEIVED", closed: "CLOSED" };
  const next = map[body.decision!];
  await db.returnRequest.update({
    where: { id: body.id },
    data: { status: next, note: body?.note, decidedAt: next === "REJECTED" ? new Date() : undefined },
  });
  await logAudit({ action: "RETURN_DECISION", entity: "return_request", entityId: body.id, before: { status: rr.status }, after: { status: next } });
  return ok({ status: next });
}
