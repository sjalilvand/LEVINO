import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { logAudit } from "@/lib/audit";
import { confirmPurchaseAtPartner, cancelAtPartner, applyPurchaseConfirmation, applyRejection } from "@/lib/gateways/credit";
import { awardLoyaltyForOrder } from "@/lib/loyalty";
import { notifyUser } from "@/lib/notify";
import { randomBytes } from "crypto";

export const runtime = "nodejs";

/**
 * POST /api/v1/admin/credit/applications/{id}/decision — تصمیم اعتباردهنده (بخش ۲۳-۳ سند)
 * پیش‌نویس ← ارسال به شریک ← بررسی ← اقدام مشتری ← تأیید/رد ← تأیید خرید ← لغو/انقضا/اصلاح
 * تأیید/رد از طریق آداپتور شریک اعمال می‌شود (SIMULATION | LIVE پس از قرارداد).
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
    // لغو نزد شریک از طریق آداپتور (در LIVE در صورت شکست، ادامه نمی‌دهیم)
    try {
      await cancelAtPartner(app.provider, app, body?.note);
    } catch (e) {
      return err("PARTNER_ERROR", (e as Error).message, 502);
    }
    await db.creditApplication.update({
      where: { id },
      data: { status: "REJECTED", statusNote: body?.note, decidedAt: new Date() },
    });
    await applyRejection(
      {
        id: app.id,
        orderId: app.orderId,
        orderStatus: app.order.status,
        items: app.order.items.map((i) => ({ productId: i.productId, qty: i.qty })),
      },
      body?.note,
      user.id
    );
    await logAudit({ action: "CREDIT_REJECT", entity: "credit_application", entityId: id, after: { note: body?.note } });
    return ok({ status: "REJECTED", orderStatus: "CANCELLED" });
  }

  // تأیید: تأیید خرید نزد شریک + ایجاد جدول اقساط + وضعیت تسویه مستقل
  if (!["SUBMITTED", "UNDER_REVIEW", "ACTION_REQUIRED"].includes(app.status)) {
    return err("BAD_STATE", "این درخواست در وضعیت قابل تأیید نیست", 409);
  }

  try {
    await confirmPurchaseAtPartner(app.provider, app);
  } catch (e) {
    return err("PARTNER_ERROR", (e as Error).message, 502);
  }

  const externalRef = app.externalRef ?? `${app.provider.code.toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
  await db.creditApplication.update({
    where: { id },
    data: { status: "PURCHASE_CONFIRMED", decidedAt: new Date(), statusNote: "خرید نزد شریک تأیید شد", externalRef },
  });

  const { scheduleCount } = await applyPurchaseConfirmation(
    {
      id: app.id,
      orderId: app.orderId,
      months: app.months,
      monthlyInstallment: app.monthlyInstallment,
      totalPayable: app.totalPayable,
      financedAmount: app.financedAmount,
      orderTotal: app.order.total,
      orderStatus: app.order.status,
      providerCode: app.provider.code,
      planId: app.planId,
    },
    externalRef,
    user.id
  );

  await logAudit({ action: "CREDIT_APPROVE", entity: "credit_application", entityId: id, after: { externalRef, months: app.months } });

  // امتیاز باشگاه مشتریان برای خرید اقساطی موفق + اعلان
  if (app.userId) {
    await awardLoyaltyForOrder(app.orderId, app.userId, app.order.total);
    await notifyUser(app.userId, "ORDER", `سفارش ${app.order.code} تأیید شد`, "خرید اقساطی نزد شریک تأیید شد؛ جدول اقساط صادر شد و آماده‌سازی آغاز می‌شود.", `/orders/${app.orderId}`);
  }

  return ok({ status: "PURCHASE_CONFIRMED", externalRef, scheduleCount, orderStatus: "CONFIRMED" });
}
