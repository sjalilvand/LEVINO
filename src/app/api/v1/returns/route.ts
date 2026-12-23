import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { clientIp } from "@/lib/api";

export const runtime = "nodejs";

/**
 * POST /api/v1/returns — درخواست مرجوعی (بخش ۲۳-۴ سند)
 * گردش: درخواست ← بررسی ← تأیید/رد ← دریافت کالا ← ارزیابی ← برگشت وجه و اصلاح بدهی نزد شریک ← بسته‌شدن
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const body = await readJson<{ orderId?: string; reason?: string; items?: { orderItemId: string; qty: number }[] }>(req);
  if (!body?.orderId || !body?.reason?.trim()) return err("BAD_REQUEST", "شناسه سفارش و دلیل مرجوعی الزامی است");

  const order = await db.order.findUnique({ where: { id: body.orderId }, include: { items: true } });
  if (!order) return err("NOT_FOUND", "سفارش یافت نشد", 404);
  if (order.userId !== user.id) return err("FORBIDDEN", "دسترسی مجاز نیست", 403);
  if (!["DELIVERED", "COMPLETED", "SHIPPED"].includes(order.status)) {
    return err("BAD_STATE", "این سفارش در وضعیت قابل مرجوع‌سازی نیست", 409);
  }
  const existingOpen = await db.returnRequest.findFirst({
    where: { orderId: order.id, status: { in: ["REQUESTED", "UNDER_REVIEW", "APPROVED", "RECEIVED"] } },
  });
  if (existingOpen) return err("DUPLICATE", "برای این سفارش درخواست مرجوعی باز وجود دارد", 409);

  const validItems = (body.items ?? []).filter((i) => order.items.some((oi) => oi.id === i.orderItemId && i.qty > 0));
  if (validItems.length === 0) return err("BAD_ITEMS", "اقلام مرجوعی معتبر نیست");

  const count = await db.returnRequest.count();
  const rr = await db.returnRequest.create({
    data: {
      code: `RET-${1000 + count + 1}`,
      orderId: order.id, userId: user.id, reason: body.reason.trim(), status: "REQUESTED",
      items: { create: validItems.map((i) => ({ orderItemId: i.orderItemId, qty: Math.floor(i.qty) })) },
    },
  });
  await logAudit({ action: "RETURN_REQUEST", entity: "return", entityId: rr.id, after: { code: rr.code, orderId: order.id }, userId: user.id, ip: clientIp(req) });
  return ok({ returnRequest: { id: rr.id, code: rr.code, status: rr.status } });
}
