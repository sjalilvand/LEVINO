import { db } from "@/lib/db";
import { ok, ERR_NOT_FOUND, err } from "@/lib/api";
import { getSessionUser, isStaff } from "@/lib/session";

export const runtime = "nodejs";

/** GET /api/v1/orders/{id} — جزئیات سفارش برای مالک یا کارکنان */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
      payments: { include: { attempts: true, refunds: true } },
      shipments: { include: { events: true } },
      installations: true,
      returns: { include: { items: true } },
      creditApplication: { include: { provider: true, plan: true, schedule: { orderBy: { monthNo: "asc" } } } },
      user: { select: { id: true, phone: true, name: true } },
    },
  });
  if (!order) return ERR_NOT_FOUND("سفارش یافت نشد");
  if (!user || (order.userId !== user.id && !isStaff(user.role))) {
    return err("FORBIDDEN", "دسترسی مجاز نیست", 403);
  }
  return ok({ order });
}
