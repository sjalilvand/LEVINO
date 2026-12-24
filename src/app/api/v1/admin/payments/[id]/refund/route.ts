import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { ORDER_STATUS } from "@/lib/status";
import { releaseStock, restoreStock } from "@/lib/stock";
import { logAudit } from "@/lib/audit";
import { refundGatewayPayment } from "@/lib/gateways/zarinpal";

export const runtime = "nodejs";

/**
 * POST /api/v1/admin/payments/{id}/refund — برگشت وجه (بخش ۱۵ سند)
 * برگشت وجه بدون اصلاح بدهی نزد شریک اعتباری ممنوع است (کنترل حیاتی سند)
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return err("FORBIDDEN", "برگشت وجه در صلاحیت مالی است", 403);
  const body = await readJson<{ reason?: string }>(req);

  const payment = await db.payment.findUnique({ where: { id }, include: { order: { include: { items: true } } } });
  if (!payment) return ERR_NOT_FOUND("پرداخت یافت نشد");
  if (payment.method === "INSTALLMENT") {
    return err("CREDIT_REFUND", "برگشت وجه سفارش اعتباری فقط از مسیر مرجوعی با اصلاح بدهی نزد شریک انجام می‌شود", 409);
  }
  if (payment.status !== "VERIFIED") return err("BAD_STATE", "فقط پرداخت تأییدشده قابل برگشت است", 409);

  // برگشت وجه از طریق درگاه (SIMULATION: آنی — LIVE: refund.json زرین‌پال)
  const refundResult = await refundGatewayPayment({ paymentId: payment.id, authority: payment.authority, amount: payment.amount });
  if (!refundResult.ok) {
    await logAudit({ action: "PAYMENT_REFUND_FAILED", entity: "payment", entityId: payment.id, after: { message: refundResult.message } });
    return err("GATEWAY_REFUND_FAILED", `برگشت وجه در درگاه ناموفق بود: ${refundResult.message}`, 502);
  }

  await db.$transaction(async (tx) => {
    await tx.refund.create({
      data: { paymentId: payment.id, amount: payment.amount, reason: body?.reason, userId: user.id },
    });
    await tx.payment.update({ where: { id: payment.id }, data: { status: "REFUNDED", refundedAt: new Date() } });
  });

  const order = payment.order;
  const newStatus = ["DELIVERED", "COMPLETED"].includes(order.status) ? ORDER_STATUS.RETURNED : ORDER_STATUS.CANCELLED;
  await db.orderStatusHistory.create({
    data: { orderId: order.id, from: order.status, to: newStatus, note: `برگشت وجه کامل (${body?.reason ?? "بدون توضیح"})`, userId: user.id },
  });
  await db.order.update({ where: { id: order.id }, data: { status: newStatus } });
  if (newStatus === ORDER_STATUS.CANCELLED) {
    await releaseStock(order.items.map((i) => ({ productId: i.productId, qty: i.qty })), order.id);
  } else {
    await restoreStock(order.items.map((i) => ({ productId: i.productId, qty: i.qty })), order.id, "REFUND");
  }
  await db.settlement.updateMany({
    where: { paymentId: payment.id },
    data: { status: "DISCREPANCY", note: "برگشت وجه کامل انجام شد" },
  });

  await logAudit({ action: "PAYMENT_REFUND", entity: "payment", entityId: payment.id, after: { amount: payment.amount.toString(), reason: body?.reason } });
  return ok({ status: "REFUNDED", orderStatus: newStatus });
}
