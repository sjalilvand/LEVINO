import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { ORDER_STATUS } from "@/lib/status";
import { restoreStock } from "@/lib/stock";
import { logAudit } from "@/lib/audit";
import { parseTomanToIrr } from "@/lib/money";

export const runtime = "nodejs";

/**
 * POST /api/v1/admin/returns/{id}/refund — برگشت وجه + اصلاح بدهی نزد شریک (بخش ۱۵ و ۲۳-۴ سند)
 * کنترل حیاتی: برگشت وجه بدون اصلاح بدهی نزد شریک اعتباری ممنوع است
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return err("FORBIDDEN", "برگشت وجه در صلاحیت مالی است", 403);
  const body = await readJson<{ debtAdjusted?: boolean; refundAmount?: string | number; note?: string }>(req);

  const rr = await db.returnRequest.findUnique({
    where: { id },
    include: { order: { include: { items: true, payments: true, creditApplication: true } } },
  });
  if (!rr) return ERR_NOT_FOUND("درخواست مرجوعی یافت نشد");
  if (!["APPROVED", "RECEIVED"].includes(rr.status)) {
    return err("BAD_STATE", "ابتدا درخواست را تأیید و کالا را دریافت کنید", 409);
  }

  // سفارش اعتباری: اصلاح بدهی نزد شریک اجباری است
  if (rr.order.method === "INSTALLMENT") {
    if (!body?.debtAdjusted) {
      return err("DEBT_ADJUSTMENT_REQUIRED", "برگشت وجه سفارش اعتباری بدون اصلاح بدهی و اقساط نزد شریک مجاز نیست (کنترل حیاتی سند)", 409);
    }
    if (rr.order.creditApplication) {
      await db.installmentSchedule.updateMany({
        where: { applicationId: rr.order.creditApplication.id, status: "PENDING" },
        data: { status: "ADJUSTED" },
      });
      await db.creditApplication.update({
        where: { id: rr.order.creditApplication.id },
        data: { statusNote: "مرجوعی: بدهی و اقساط نزد شریک اصلاح شد" },
      });
    }
    await db.settlement.updateMany({
      where: { orderId: rr.orderId, type: "CREDIT" },
      data: { status: "DISCREPANCY", note: "مرجوعی با اصلاح بدهی نزد شریک" },
    });
  } else {
    const verified = rr.order.payments.find((p) => p.status === "VERIFIED");
    if (verified) {
      const amount = body?.refundAmount ? parseTomanToIrr(body.refundAmount) : verified.amount;
      await db.refund.create({ data: { paymentId: verified.id, amount, reason: rr.reason, userId: user.id } });
      await db.payment.update({ where: { id: verified.id }, data: { status: "REFUNDED", refundedAt: new Date() } });
    }
  }

  await restoreStock(rr.order.items.map((i) => ({ productId: i.productId, qty: i.qty })), rr.id, "RETURN");

  await db.returnRequest.update({
    where: { id },
    data: {
      status: "REFUNDED",
      refundAmount: body?.refundAmount ? parseTomanToIrr(body.refundAmount) : rr.order.total,
      debtAdjusted: rr.order.method === "INSTALLMENT" ? true : undefined,
      note: body?.note,
    },
  });
  await db.orderStatusHistory.create({
    data: { orderId: rr.orderId, from: rr.order.status, to: ORDER_STATUS.RETURNED, note: `مرجوعی ${rr.code} تکمیل شد`, userId: user.id },
  });
  await db.order.update({ where: { id: rr.orderId }, data: { status: ORDER_STATUS.RETURNED } });

  await logAudit({ action: "RETURN_REFUND", entity: "return_request", entityId: id, after: { debtAdjusted: rr.order.method === "INSTALLMENT" } });
  return ok({ status: "REFUNDED", orderStatus: ORDER_STATUS.RETURNED });
}
