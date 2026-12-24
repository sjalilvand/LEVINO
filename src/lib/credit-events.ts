import { db } from "@/lib/db";
import { ORDER_STATUS } from "@/lib/status";
import { applyPurchaseConfirmation, applyRejection } from "@/lib/gateways/credit";

/**
 * پردازش رویدادهای ورودی از اعتباردهنده (وب‌هوک امضادار — بخش ۲۳-۳ سند)
 * رویدادهای پشتیبانی‌شده:
 *   application.under_review | application.action_required | application.approved
 *   application.rejected | application.purchase_confirmed | installment.paid
 */

export type PartnerEventPayload = {
  event?: string;
  externalRef?: string;
  note?: string;
  monthNo?: number;
  status?: string;
  data?: Record<string, unknown>;
};

export type EventOutcome = { handled: boolean; event: string; applicationId?: string; status?: string; message: string };

const SUPPORTED = [
  "application.under_review",
  "application.action_required",
  "application.approved",
  "application.rejected",
  "application.purchase_confirmed",
  "installment.paid",
];

export async function processPartnerEvent(providerCode: string, payload: PartnerEventPayload): Promise<EventOutcome> {
  const event = (payload.event ?? "").toLowerCase();
  if (!SUPPORTED.includes(event)) {
    return { handled: false, event: event || "-", message: "رویداد پشتیبانی نمی‌شود" };
  }
  if (!payload.externalRef) {
    return { handled: false, event, message: "externalRef الزامی است" };
  }

  const app = await db.creditApplication.findFirst({
    where: { externalRef: payload.externalRef },
    include: { provider: true, order: { include: { items: true } } },
  });
  if (!app || app.provider.code !== providerCode) {
    return { handled: false, event, message: "درخواست اعتبار مطابق externalRef یافت نشد" };
  }

  const base = { handled: true, event, applicationId: app.id };

  switch (event) {
    case "application.under_review": {
      await db.creditApplication.update({ where: { id: app.id }, data: { status: "UNDER_REVIEW", statusNote: payload.note ?? "بررسی در جریان است (شریک)" } });
      return { ...base, status: "UNDER_REVIEW", message: "وضعیت به «در حال بررسی» تغییر کرد" };
    }
    case "application.action_required": {
      await db.creditApplication.update({ where: { id: app.id }, data: { status: "ACTION_REQUIRED", statusNote: payload.note ?? "اقدام مشتری لازم است (شریک)" } });
      return { ...base, status: "ACTION_REQUIRED", message: "وضعیت به «نیازمند اقدام مشتری» تغییر کرد" };
    }
    case "application.approved": {
      await db.creditApplication.update({ where: { id: app.id }, data: { status: "APPROVED", statusNote: payload.note ?? "اعتبارسنجی تأیید شد (شریک)" } });
      return { ...base, status: "APPROVED", message: "اعتبار تأیید شد؛ در انتظار پرداخت پیش‌پرداخت و تأیید خرید" };
    }
    case "application.rejected": {
      await db.creditApplication.update({ where: { id: app.id }, data: { status: "REJECTED", statusNote: payload.note ?? "درخواست رد شد (شریک)", decidedAt: new Date() } });
      await applyRejection(
        {
          id: app.id,
          orderId: app.orderId,
          orderStatus: app.order.status,
          items: app.order.items.map((i) => ({ productId: i.productId, qty: i.qty })),
        },
        payload.note
      );
      return { ...base, status: "REJECTED", message: "درخواست رد شد و سفارش لغو گردید" };
    }
    case "application.purchase_confirmed": {
      if (app.status === "PURCHASE_CONFIRMED") {
        return { ...base, status: "PURCHASE_CONFIRMED", message: "قبلاً تأیید شده است (idempotency)" };
      }
      if (!["SUBMITTED", "UNDER_REVIEW", "ACTION_REQUIRED", "APPROVED"].includes(app.status)) {
        return { ...base, status: app.status, handled: false, message: `وضعیت فعلی (${app.status}) اجازه تأیید خرید نمی‌دهد` };
      }
      const externalRef = app.externalRef ?? payload.externalRef;
      await db.creditApplication.update({
        where: { id: app.id },
        data: { status: "PURCHASE_CONFIRMED", statusNote: "خرید نزد شریک تأیید شد (وب‌هوک شریک)", decidedAt: new Date(), externalRef },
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
        externalRef
      );
      return { ...base, status: "PURCHASE_CONFIRMED", message: `خرید تأیید شد و ${scheduleCount} قسط ایجاد گردید` };
    }
    case "installment.paid": {
      const monthNo = Math.floor(Number(payload.monthNo ?? 0));
      if (!monthNo) return { ...base, handled: false, event, message: "monthNo الزامی است" };
      const row = await db.installmentSchedule.findFirst({ where: { applicationId: app.id, monthNo } });
      if (!row) return { ...base, handled: false, event, message: `قسط ${monthNo} یافت نشد` };
      if (row.status === "PAID") return { ...base, status: "PAID", message: "این قسط قبلاً تسویه شده است (idempotency)" };
      await db.installmentSchedule.update({
        where: { id: row.id },
        data: { status: "PAID", paidAt: new Date() },
      });
      await db.creditApplication.update({ where: { id: app.id }, data: { statusNote: `قسط ${monthNo} نزد شریک تسویه شد` } });
      return { ...base, status: "PAID", message: `قسط ${monthNo} پرداخت‌شده ثبت شد` };
    }
    default:
      return { handled: false, event, message: "رویداد پشتیبانی نمی‌شود" };
  }
}
