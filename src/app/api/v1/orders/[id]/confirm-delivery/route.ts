import { db } from "@/lib/db";
import { ok, err, ERR_NOT_FOUND } from "@/lib/api";
import { getSessionUser, isStaff } from "@/lib/session";
import { ORDER_TRANSITIONS, ORDER_STATUS, ORDER_STATUS_LABEL } from "@/lib/status";
import { logAudit } from "@/lib/audit";
import { notifyUser } from "@/lib/notify";

export const runtime = "nodejs";

/**
 * POST /api/v1/orders/{id}/confirm-delivery — تأیید تحویل توسط مشتری (امانت‌داری وجه — باسلام)
 * سفارش تحویل‌شده → تکمیل‌شده با تأیید مشتری؛ در حالت LIVE این همان لحظه آزادسازی وجه به فروشگاه است.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const order = await db.order.findUnique({ where: { id } });
  if (!order) return ERR_NOT_FOUND("سفارش یافت نشد");
  if (order.userId !== user.id && !isStaff(user.role)) return err("FORBIDDEN", "دسترسی مجاز نیست", 403);

  const allowed = ORDER_TRANSITIONS[order.status] ?? [];
  if (order.status === ORDER_STATUS.DELIVERED) {
    const updated = await db.order.update({
      where: { id },
      data: { status: ORDER_STATUS.COMPLETED, customerConfirmedAt: new Date() },
    });
    await db.orderStatusHistory.create({
      data: { orderId: order.id, from: order.status, to: ORDER_STATUS.COMPLETED, note: "تأیید تحویل و رضایت مشتری — آزادسازی وجه امانی", userId: user.id },
    });
    await notifyUser(
      order.userId ?? user.id,
      "ORDER",
      `سفارش ${order.code} تکمیل شد`,
      "از خرید شما متشکریم! با ثبت نظر درباره کالاها، امتیاز باشگاه مشتریان بگیرید.",
      `/orders/${order.id}`
    );
    await logAudit({
      action: "ORDER_CUSTOMER_CONFIRM", entity: "order", entityId: order.id,
      before: { status: order.status }, after: { status: updated.status }, userId: user.id,
    });
    return ok({ order: { id: updated.id, code: updated.code, status: updated.status, customerConfirmedAt: updated.customerConfirmedAt } });
  }

  if (allowed.includes(ORDER_STATUS.COMPLETED)) {
    return err("NOT_DELIVERED", `برای تأیید مشتری، سفارش باید «تحویل‌شده» باشد (وضعیت فعلی: ${ORDER_STATUS_LABEL[order.status] ?? order.status})`, 409);
  }
  return err("BAD_TRANSITION", `گذار از «${order.status}» به تأیید مشتری مجاز نیست`, 409);
}
