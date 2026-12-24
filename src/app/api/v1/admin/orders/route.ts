import { db } from "@/lib/db";
import { ok } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/orders — فهرست سفارش‌ها برای پنل */
export async function GET(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const sp = new URL(req.url).searchParams;
  const status = sp.get("status");
  const q = sp.get("q")?.trim();
  const method = sp.get("method");
  const page = Math.max(1, Number(sp.get("page") ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(sp.get("pageSize") ?? 20)));

  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (method) where.method = method;
  if (q) where.OR = [{ code: { contains: q } }, { city: { contains: q } }];

  const [total, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        items: true,
        user: { select: { phone: true, name: true } },
        creditApplication: { include: { provider: true, schedule: true } },
        payments: true,
      },
    }),
  ]);

  return ok({
    total, page, pageSize,
    items: orders.map((o) => ({
      id: o.id, code: o.code, status: o.status, method: o.method,
      total: o.total, city: o.city, shippingMethod: o.shippingMethod,
      createdAt: o.createdAt,
      customer: o.user ? { phone: o.user.phone, name: o.user.name } : null,
      itemCount: o.items.length,
      provider: o.creditApplication?.provider.name,
      paymentStatus: o.payments[0]?.status,
      paymentProvider: o.payments[0]?.provider,
      creditStatus: o.creditApplication?.status,
      creditScheduleCount: o.creditApplication?.schedule.length ?? 0,
    })),
  });
}
