import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { getSessionUser, isStaff } from "@/lib/session";
import { ORDER_STATUS } from "@/lib/status";
import { logAudit } from "@/lib/audit";
import { randomBytes } from "crypto";

export const runtime = "nodejs";

/**
 * POST /api/v1/payments/intents — ایجاد Payment Intent سمت سرور (بخش ۱۵ سند)
 * مبلغ، سفارش و درگاه در سرور تعیین می‌شود؛ اطلاعات حساس کارت هرگز به فروشگاه نمی‌رسد
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const body = await readJson<{ orderId?: string; provider?: string }>(req);
  if (!body?.orderId) return err("BAD_REQUEST", "شناسه سفارش الزامی است");

  const order = await db.order.findUnique({ where: { id: body.orderId }, include: { payments: true } });
  if (!order) return err("NOT_FOUND", "سفارش یافت نشد", 404);
  if (order.userId !== user.id && !isStaff(user.role)) return err("FORBIDDEN", "دسترسی مجاز نیست", 403);
  if (order.status !== ORDER_STATUS.AWAITING_PAYMENT) {
    return err("BAD_ORDER_STATE", "این سفارش در وضعیت انتظار پرداخت نیست", 409);
  }

  // استفاده مجدد از پرداخت باز موجود (جلوگیری از ثبت چندباره)
  const open = order.payments.find((p) => ["CREATED", "REDIRECTED", "AWAITING_RESULT"].includes(p.status));
  if (open) {
    return ok({ intentToken: open.intentToken, gatewayUrl: `/mock-payment?intent=${open.intentToken}`, reused: true });
  }

  const intentToken = randomBytes(24).toString("hex");
  const payment = await db.payment.create({
    data: {
      orderId: order.id,
      provider: body?.provider === "ZARINPAL" || !body?.provider ? "ZARINPAL" : body.provider,
      method: order.method === "CASH" ? "CASH" : "INSTALLMENT",
      amount: order.total,
      status: "CREATED",
      intentToken,
    },
  });
  await logAudit({ action: "PAYMENT_INTENT", entity: "payment", entityId: payment.id, after: { amount: payment.amount.toString() } });
  return ok({ intentToken, gatewayUrl: `/mock-payment?intent=${intentToken}`, reused: false });
}
