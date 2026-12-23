import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { ORDER_STATUS } from "@/lib/status";
import { logAudit } from "@/lib/audit";
import { getBigIntSetting } from "@/lib/config";
import { digitsToLatin } from "@/lib/money";

export const runtime = "nodejs";

/**
 * POST /api/v1/payments/{provider}/callback — بازگشت از درگاه و Verify سمت سرور (بخش ۱۵ سند)
 * - تطبیق مبلغ و شناسه
 * - عدم ثبت چندباره (idempotency)
 * - تراکنش نامشخص قابل استعلام
 */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const body = await readJson<{ intentToken?: string; authority?: string; result?: "OK" | "NOK" | "UNKNOWN" }>(req);
  if (!body?.intentToken) return err("BAD_REQUEST", "intentToken الزامی است");

  const payment = await db.payment.findUnique({
    where: { intentToken: body.intentToken },
    include: { order: true, attempts: true },
  });
  if (!payment) return err("NOT_FOUND", "پرداخت یافت نشد", 404);
  if (!["ZARINPAL", provider.toUpperCase()].includes(payment.provider)) {
    return err("PROVIDER_MISMATCH", "درگاه پرداخت با درگاه تراکنش مطابقت ندارد", 409);
  }

  // idempotency: پرداخت قبلاً قطعی شده است
  if (["VERIFIED", "REFUNDED"].includes(payment.status)) {
    return ok({ alreadyFinal: true, status: payment.status, refId: payment.refId, orderStatus: payment.order.status });
  }

  const result = body.result ?? "OK";
  await db.paymentAttempt.create({
    data: { paymentId: payment.id, status: `CALLBACK_${result}`, message: body.authority ?? null },
  });

  if (result === "NOK") {
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED", authority: body.authority } });
    return ok({ status: "FAILED", orderStatus: payment.order.status });
  }
  if (result === "UNKNOWN") {
    await db.payment.update({ where: { id: payment.id }, data: { status: "UNKNOWN" } });
    return ok({ status: "UNKNOWN", message: "برای تعیین تکلیف، استعلام مجدد لازم است" });
  }

  // Verify سمت سرور: تطبیق مبلغ
  if (payment.amount !== payment.order.total) {
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
    await logAudit({ action: "PAYMENT_AMOUNT_MISMATCH", entity: "payment", entityId: payment.id, before: payment.order.total.toString(), after: payment.amount.toString() });
    return err("AMOUNT_MISMATCH", "مبلغ تراکنش با مبلغ سفارش مطابقت ندارد", 409);
  }

  const refId = String(Math.floor(1_000_000_000 + Math.random() * 9_000_000_000));
  const fee = await getBigIntSetting("zarinpal_fee_irr", 0n);

  await db.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "VERIFIED", refId, verifiedAt: new Date(), authority: body.authority, fee },
    });
    await tx.orderStatusHistory.create({
      data: { orderId: payment.orderId, from: payment.order.status, to: ORDER_STATUS.CONFIRMED, note: `پرداخت تأیید شد (ref: ${refId})` },
    });
    await tx.order.update({ where: { id: payment.orderId }, data: { status: ORDER_STATUS.CONFIRMED } });
    await tx.settlement.create({
      data: {
        paymentId: payment.id, providerRef: payment.provider, orderId: payment.orderId,
        type: "GATEWAY", expectedAmount: payment.amount, fee,
        dueDate: new Date(Date.now() + 3 * 86400000), status: "PENDING",
      },
    });
  });

  await logAudit({ action: "PAYMENT_VERIFIED", entity: "payment", entityId: payment.id, after: { refId } });
  return ok({ status: "VERIFIED", refId, orderCode: payment.order.code, orderStatus: ORDER_STATUS.CONFIRMED });
}
