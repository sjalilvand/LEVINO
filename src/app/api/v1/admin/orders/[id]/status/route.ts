import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { ORDER_TRANSITIONS, ORDER_STATUS, ORDER_STATUS_LABEL } from "@/lib/status";
import { releaseStock, deductStock } from "@/lib/stock";
import { logAudit } from "@/lib/audit";
import { addWalletTx } from "@/lib/wallet";
import { notifyUser } from "@/lib/notify";
import { formatToman } from "@/lib/money";

export const runtime = "nodejs";

/**
 * POST /api/v1/admin/orders/{id}/status — گذار وضعیت سفارش (بخش ۲۳-۱ سند)
 * پیش‌نویس ← انتظار پرداخت/اعتبار ← تأیید تجاری ← آماده‌سازی ← آماده ارسال ← ارسال‌شده ← تحویل‌شده ← تکمیل‌شده
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const body = await readJson<{ to?: string; note?: string; trackingCode?: string; carrierName?: string; installDate?: string }>(req);
  const to = body?.to;
  if (!to) return err("BAD_REQUEST", "وضعیت مقصد الزامی است");

  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) return ERR_NOT_FOUND("سفارش یافت نشد");

  const allowed = ORDER_TRANSITIONS[order.status] ?? [];
  if (!allowed.includes(to)) {
    return err("BAD_TRANSITION", `گذار از «${order.status}» به «${to}» مجاز نیست`, 409);
  }

  // اثرهای جانبی وضعیت‌ها
  if (to === ORDER_STATUS.SHIPPED) {
    if (!body?.trackingCode?.trim()) return err("TRACKING_REQUIRED", "کد رهگیری برای ارسال الزامی است", 409);
    const sh = await db.shipment.create({
      data: {
        orderId: order.id, method: order.shippingMethod, carrierName: body.carrierName ?? "پیک LEVINO",
        trackingCode: body.trackingCode.trim(), status: "SHIPPED", fee: order.shipping, city: order.city,
        events: { create: { status: "SHIPPED", note: "خروج از انبار" } },
      },
    });
    void sh;
  }
  if (to === ORDER_STATUS.DELIVERED) {
    await deductStock(order.items.map((i) => ({ productId: i.productId, qty: i.qty })), order.id);
    const sh = await db.shipment.findFirst({ where: { orderId: order.id, status: { in: ["SHIPPED", "PENDING", "PREPARING"] } } });
    if (sh) {
      await db.shipment.update({ where: { id: sh.id }, data: { status: "DELIVERED" } });
      await db.shipmentEvent.create({ data: { shipmentId: sh.id, status: "DELIVERED", note: "تحویل به مشتری" } });
    }
    // برای کالاهای نیازمند نصب، رکورد نصب ایجاد می‌شود (بخش ۱۶ سند)
    const needsInstall = await db.product.findMany({
      where: { id: { in: order.items.map((i) => i.productId) }, requiresInstall: true },
    });
    if (needsInstall.length > 0) {
      const existing = await db.installation.findFirst({ where: { orderId: order.id } });
      if (!existing) {
        await db.installation.create({
          data: {
            orderId: order.id,
            technicianName: "تکنسین مجاز LEVINO",
            scheduledAt: body?.installDate ? new Date(body.installDate) : new Date(Date.now() + 2 * 86400000),
            status: "PENDING",
          },
        });
      }
    }
  }
  if (to === ORDER_STATUS.CANCELLED || to === ORDER_STATUS.EXPIRED) {
    // آزادسازی رزرو موجودی فقط اگر تحویل نشده باشد
    if (!["DELIVERED", "COMPLETED"].includes(order.status)) {
      await releaseStock(order.items.map((i) => ({ productId: i.productId, qty: i.qty })), order.id);
    }
    // بازگرداندن مصرف کوپن
    if (order.couponCode) {
      await db.coupon.updateMany({ where: { code: order.couponCode }, data: { usedCount: { decrement: 1 } } });
    }
    // برگشت مبلغ مصرف‌شده از کیف پول (دیجی‌پی)
    if (order.walletUsed > 0n && order.userId) {
      await addWalletTx({
        userId: order.userId, amount: order.walletUsed, type: "REFUND",
        refType: "ORDER", refId: order.id, note: `برگشت مبلغ کیف پول سفارش ${order.code} (${ORDER_STATUS_LABEL[to]})`,
      });
      await notifyUser(order.userId, "WALLET", "برگشت وجه به کیف پول", `${formatToman(order.walletUsed)} به کیف پول شما برگشت داده شد.`, "/account/wallet");
    }
  }

  // اعلان وضعیت به مشتری
  if (order.userId) {
    if (to === ORDER_STATUS.SHIPPED && body?.trackingCode) {
      await notifyUser(order.userId, "ORDER", `سفارش ${order.code} ارسال شد`, `کد رهگیری: ${body.trackingCode}`, `/orders/${order.id}`);
    } else if (to === ORDER_STATUS.DELIVERED) {
      await notifyUser(order.userId, "ORDER", `سفارش ${order.code} تحویل شد`, "لطفاً پس از بررسی، تحویل را تأیید کنید تا سفارش تکمیل شود (امانت‌داری وجه).", `/orders/${order.id}`);
    } else if (to === ORDER_STATUS.CANCELLED || to === ORDER_STATUS.EXPIRED) {
      await notifyUser(order.userId, "ORDER", `سفارش ${order.code} ${ORDER_STATUS_LABEL[to]} شد`, body?.note ?? "در صورت پرداخت، مبلغ به کیف پول شما برگشت داده می‌شود.", `/orders/${order.id}`);
    }
  }

  await db.orderStatusHistory.create({ data: { orderId: order.id, from: order.status, to, note: body?.note, userId: user.id } });
  const updated = await db.order.update({ where: { id }, data: { status: to } });
  await logAudit({ action: "ORDER_STATUS", entity: "order", entityId: order.id, before: { status: order.status }, after: { status: to, note: body?.note } });

  return ok({ order: { id: updated.id, code: updated.code, status: updated.status } });
}
