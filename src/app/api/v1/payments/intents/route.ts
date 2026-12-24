import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { getSessionUser, isStaff } from "@/lib/session";
import { ORDER_STATUS } from "@/lib/status";
import { logAudit } from "@/lib/audit";
import { randomBytes } from "crypto";
import { startGatewayPayment, resolveOrigin, getGatewayConfig, isLiveReady } from "@/lib/gateways/zarinpal";

export const runtime = "nodejs";

/**
 * POST /api/v1/payments/intents — ایجاد Payment Intent سمت سرور (بخش ۱۵ سند)
 * مبلغ، سفارش و درگاه در سرور تعیین می‌شود؛ اطلاعات حساس کارت هرگز به فروشگاه نمی‌رسد.
 * درگاه طبق آداپتور زرین‌پال: SIMULATION (درگاه داخلی) یا LIVE (REST نسخه ۴ زرین‌پال).
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const body = await readJson<{ orderId?: string; provider?: string }>(req);
  if (!body?.orderId) return err("BAD_REQUEST", "شناسه سفارش الزامی است");

  const order = await db.order.findUnique({ where: { id: body.orderId }, include: { payments: true, user: { select: { phone: true } } } });
  if (!order) return err("NOT_FOUND", "سفارش یافت نشد", 404);
  if (order.userId !== user.id && !isStaff(user.role)) return err("FORBIDDEN", "دسترسی مجاز نیست", 403);
  if (order.status !== ORDER_STATUS.AWAITING_PAYMENT) {
    return err("BAD_ORDER_STATE", "این سفارش در وضعیت انتظار پرداخت نیست", 409);
  }

  // استفاده مجدد از پرداخت باز موجود (جلوگیری از ثبت چندباره)
  const open = order.payments.find((p) => ["CREATED", "REDIRECTED", "AWAITING_RESULT"].includes(p.status));
  if (open?.authority) {
    // بازسازی URL درگاه از روی authority موجود (StartPay در LIVE، صفحه داخلی در SIMULATION)
    const cfg = await getGatewayConfig();
    const gatewayUrl =
      cfg.mode === "LIVE" && isLiveReady(cfg)
        ? `${cfg.baseUrl}/pg/StartPay/${open.authority}`
        : `/mock-payment?intent=${open.intentToken}`;
    return ok({ intentToken: open.intentToken, gatewayUrl, mode: cfg.mode, reused: true });
  }

  const origin = await resolveOrigin(req);
  let paymentId: string;
  let intentToken: string;
  if (open) {
    paymentId = open.id;
    intentToken = open.intentToken;
  } else {
    intentToken = randomBytes(24).toString("hex");
    const created = await db.payment.create({
      data: {
        orderId: order.id,
        provider: body?.provider === "ZARINPAL" || !body?.provider ? "ZARINPAL" : body.provider,
        method: order.method === "CASH" ? "CASH" : "INSTALLMENT",
        amount: order.total,
        status: "CREATED",
        intentToken,
      },
    });
    paymentId = created.id;
  }

  try {
    const started = await startGatewayPayment({
      paymentId,
      intentToken,
      amount: order.total,
      orderCode: order.code,
      origin,
      description: `پرداخت سفارش ${order.code} — فروشگاه LEVINO`,
      mobile: order.user?.phone,
    });
    await logAudit({ action: "PAYMENT_INTENT", entity: "payment", entityId: paymentId, after: { amount: order.total.toString(), mode: started.mode, authority: started.authority } });
    return ok({ intentToken, gatewayUrl: started.redirectUrl, mode: started.mode, reused: Boolean(open) });
  } catch (e) {
    // در خطای درگاه، پرداخت ایجادشده FAILED می‌شود تا امکان تلاش مجدد باشد
    await db.payment.update({ where: { id: paymentId }, data: { status: "FAILED" } }).catch(() => {});
    return err("GATEWAY_ERROR", (e as Error).message || "خطا در ایجاد تراکنش درگاه", 502);
  }
}
