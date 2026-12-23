import { db } from "@/lib/db";
import { ok, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/users — فهرست کاربران */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
    include: { supplierLinks: { include: { supplier: { select: { name: true } } } }, _count: { select: { orders: true } } },
  });
  return ok({
    users: users.map((u) => ({
      id: u.id, phone: u.phone, name: u.name, role: u.role, isActive: u.isActive,
      supplier: u.supplierLinks[0]?.supplier.name, orders: u._count.orders,
    })),
  });
}
