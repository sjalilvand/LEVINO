import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { ORDER_STATUS } from "@/lib/status";
import { releaseStock } from "@/lib/stock";
import { logAudit } from "@/lib/audit";
import { randomBytes } from "crypto";

export const runtime = "nodejs";

/**
 * POST /api/v1/admin/credit/applications/{id}/decision — تصمیم اعتباردهنده (بخش ۲۳-۳ سند)
 * پیش‌نویس ← ارسال به شریک ← بررسی ← اقدام مشتری ← تأیید/رد ← تأیید خرید ← لغو/انقضا/اصلاح
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return err("FORBIDDEN", "تصمیم اعتباری در صلاحیت مالی/مدیر است", 403);

  const body = await readJson<{ decision?: string; note?: string }>(req);
  const decision = body?.decision;
  if (!["under_review", "action_required", "approve", "reject"].includes(decision ?? "")) {
    return err("BAD_REQUEST", "تصمیم نامعتبر است");
  }

  const app = await db.creditApplication.findUnique({
    where: { id },
    include: { order: { include: { items: true } }, provider: true, plan: true },
  });
  if (!app) return ERR_NOT_FOUND("درخواست اعتبار یافت نشد");

  if (decision === "under_review" || decision === "action_required") {
    const status = decision === "under_review" ? "UNDER_REVIEW" : "ACTION_REQUIRED";
    await db.creditApplication.update({ where: { id }, data: { status, statusNote: body?.note } });
    await logAudit({ action: "CREDIT_DECISION", entity: "credit_application", entityId: id, after: { status } });
    return ok({ status });
  }

  if (decision === "reject") {
    await db.creditApplication.update({
      where: { id },
      data: { status: "REJECTED", statusNote: body?.note, decidedAt: new Date() },
    });
    const order = app.order;
    if (!["DELIVERED", "COMPLETED"].includes(order.status)) {
      await db.orderStatusHistory.create({ data: { orderId: order.id, from: order.status, to: ORDER_STATUS.CANCELLED, note: "درخواست اعتبار رد شد", userId: user.id } });
      await db.order.update({ where: { id: order.id }, data: { status: ORDER_STATUS.CANCELLED } });
      await releaseStock(order.items.map((i) => ({ productId: i.productId, qty: i.qty })), order.id);
    }
    await logAudit({ action: "CREDIT_REJECT", entity: "credit_application", entityId: id, after: { note: body?.note } });
    return ok({ status: "REJECTED", orderStatus: ORDER_STATUS.CANCELLED });
  }

  // تأیید: تأیید خرید نزد شریک + ایجاد جدول اقساط + وضعیت تسویه مستقل
  if (!["SUBMITTED", "UNDER_REVIEW", "ACTION_REQUIRED"].includes(app.status)) {
    return err("BAD_STATE", "این درخواست در وضعیت قابل تأیید نیست", 409);
  }
  const externalRef = `${app.provider.code.toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
  await db.creditApplication.update({
    where: { id },
    data: { status: "PURCHASE_CONFIRMED", decidedAt: new Date(), statusNote: "خرید نزد شریک تأیید شد", externalRef },
  });

  // جدول اقساط: جمع اقساط = مبلغ مشمول اعتبار + کارمزد + هزینه خدمات
  const payable = app.totalPayable - (app.order.total - app.financedAmount); // منهای پیش‌پرداخت
  const monthly = app.monthlyInstallment;
  const lastAmount = payable - monthly * BigInt(app.months - 1);
  const scheduleRows = Array.from({ length: app.months }, (_, idx) => ({
    applicationId: app.id,
    orderId: app.orderId,
    monthNo: idx + 1,
    amount: idx === app.months - 1 ? lastAmount : monthly,
    dueDate: new Date(Date.now() + (idx + 1) * 30 * 86400000),
    status: "PENDING",
  }));
  await db.installmentSchedule.createMany({ data: scheduleRows });

  await db.payment.create({
    data: {
      orderId: app.orderId, provider: app.provider.code, method: "INSTALLMENT",
      amount: app.order.total, status: "SETTLEMENT_PENDING", intentToken: `credit-${randomBytes(16).toString("hex")}`,
    },
  });
  await db.settlement.create({
    data: {
      providerRef: app.provider.code, orderId: app.orderId, type: "CREDIT",
      expectedAmount: payable,
      dueDate: new Date(Date.now() + (app.plan ? 30 : 30) * 86400000),
      status: "PENDING", note: "تسویه مبلغ مشمول اعتبار توسط شریک",
    },
  });

  await db.orderStatusHistory.create({
    data: { orderId: app.orderId, from: app.order.status, to: ORDER_STATUS.CONFIRMED, note: `اعتبار تأیید شد (${app.provider.name})`, userId: user.id },
  });
  await db.order.update({ where: { id: app.orderId }, data: { status: ORDER_STATUS.CONFIRMED } });
  await logAudit({ action: "CREDIT_APPROVE", entity: "credit_application", entityId: id, after: { externalRef, months: app.months } });

  return ok({ status: "PURCHASE_CONFIRMED", externalRef, scheduleCount: scheduleRows.length, orderStatus: ORDER_STATUS.CONFIRMED });
}
