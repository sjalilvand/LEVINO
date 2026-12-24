import { db } from "@/lib/db";
import { ORDER_STATUS } from "@/lib/status";
import { logAudit } from "@/lib/audit";
import { getBigIntSetting } from "@/lib/config";
import { verifyGatewayPayment } from "@/lib/gateways/zarinpal";
import { awardLoyaltyForOrder } from "@/lib/loyalty";
import { notifyUser } from "@/lib/notify";

/**
 * هسته مشترک callback درگاه (بخش ۱۵ سند):
 * - تطبیق مبلغ و شناسه
 * - عدم ثبت چندباره (idempotency) — کد ۱۰۱ زرین‌پال هم «قبلاً تأییدشده» است
 * - Verify فقط سمت سرور از طریق آداپتور (SIMULATION / LIVE)
 * مصرف‌کنندگان: callback مسیر درگاه، استعلام تراکنش نامشخص پنل مدیریت
 */

export type CallbackOutcome = {
  status: "VERIFIED" | "FAILED" | "UNKNOWN" | "ALREADY_FINAL";
  refId?: string | null;
  orderCode?: string;
  orderStatus?: string;
  message?: string;
};

export async function handleCallbackShared(input: {
  intentToken?: string;
  authority?: string;
  result: "OK" | "NOK" | "UNKNOWN";
}): Promise<{ outcome?: CallbackOutcome; error?: { code: string; message: string; status: number } }> {
  const payment = await db.payment.findFirst({
    where: input.intentToken ? { intentToken: input.intentToken } : { authority: input.authority ?? "_" },
    include: { order: true, attempts: true },
  });
  if (!payment) return { error: { code: "NOT_FOUND", message: "پرداخت یافت نشد", status: 404 } };
  if (payment.provider !== "ZARINPAL") {
    return { error: { code: "PROVIDER_MISMATCH", message: "درگاه پرداخت با درگاه تراکنش مطابقت ندارد", status: 409 } };
  }

  const authority = input.authority ?? payment.authority ?? "";

  // idempotency: پرداخت قبلاً قطعی شده است
  if (["VERIFIED", "REFUNDED"].includes(payment.status)) {
    return {
      outcome: {
        status: "ALREADY_FINAL",
        refId: payment.refId,
        orderCode: payment.order.code,
        orderStatus: payment.order.status,
        message: "این پرداخت قبلاً قطعی شده است",
      },
    };
  }

  await db.paymentAttempt.create({
    data: { paymentId: payment.id, status: `CALLBACK_${input.result}`, message: authority || null },
  });

  if (input.result === "NOK") {
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED", authority: authority || null } });
    return { outcome: { status: "FAILED", orderCode: payment.order.code, orderStatus: payment.order.status, message: "پرداخت ناموفق یا لغو شده است" } };
  }
  if (input.result === "UNKNOWN") {
    await db.payment.update({ where: { id: payment.id }, data: { status: "UNKNOWN", authority: authority || null } });
    return { outcome: { status: "UNKNOWN", message: "برای تعیین تکلیف، استعلام مجدد لازم است" } };
  }

  // تطبیق مبلغ سمت سرور — پیش از Verify (در صورت مصرف کیف پول، مبلغ درگاه کمتر از کل سفارش است)
  const expectedGateway = payment.order.total - (payment.order.walletUsed ?? 0n);
  if (payment.amount !== expectedGateway) {
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
    await logAudit({
      action: "PAYMENT_AMOUNT_MISMATCH",
      entity: "payment",
      entityId: payment.id,
      before: payment.order.total.toString(),
      after: payment.amount.toString(),
    });
    return { error: { code: "AMOUNT_MISMATCH", message: "مبلغ تراکنش با مبلغ سفارش مطابقت ندارد", status: 409 } };
  }

  // Verify از طریق آداپتور (SIMULATION: محلی — LIVE: verify.json نسخه ۴)
  const v = await verifyGatewayPayment({ paymentId: payment.id, amount: payment.amount, authority });
  if (!v.ok) {
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED", authority } });
    await logAudit({ action: "PAYMENT_VERIFY_FAILED", entity: "payment", entityId: payment.id, after: { code: v.code, message: v.message } });
    return { outcome: { status: "FAILED", orderCode: payment.order.code, orderStatus: payment.order.status, message: v.message ?? "تأیید پرداخت ناموفق بود" } };
  }

  const refId = v.refId ?? String(Math.floor(1_000_000_000 + Math.random() * 9_000_000_000));
  const fee = v.fee ?? (await getBigIntSetting("zarinpal_fee_irr", 0n));

  await db.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "VERIFIED", refId, verifiedAt: new Date(), authority, fee },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: payment.orderId,
        from: payment.order.status,
        to: ORDER_STATUS.CONFIRMED,
        note: `پرداخت تأیید شد (ref: ${refId})`,
      },
    });
    await tx.order.update({ where: { id: payment.orderId }, data: { status: ORDER_STATUS.CONFIRMED } });
    await tx.settlement.create({
      data: {
        paymentId: payment.id,
        providerRef: payment.provider,
        orderId: payment.orderId,
        type: "GATEWAY",
        expectedAmount: payment.amount,
        fee,
        dueDate: new Date(Date.now() + 3 * 86400000),
        status: "PENDING",
      },
    });
  });

  await logAudit({ action: "PAYMENT_VERIFIED", entity: "payment", entityId: payment.id, after: { refId } });
  if (payment.order.userId) {
    await awardLoyaltyForOrder(payment.orderId, payment.order.userId, payment.order.total);
    await notifyUser(
      payment.order.userId, "ORDER",
      `سفارش ${payment.order.code} تأیید شد`,
      `پرداخت با موفقیت انجام شد (شناسه: ${refId}) و سفارش برای آماده‌سازی ارجاع شد.`,
      `/orders/${payment.order.id}`
    );
  }
  return {
    outcome: {
      status: "VERIFIED",
      refId,
      orderCode: payment.order.code,
      orderStatus: ORDER_STATUS.CONFIRMED,
      message: v.message,
    },
  };
}
