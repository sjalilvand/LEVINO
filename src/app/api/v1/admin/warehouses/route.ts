import { db } from "@/lib/db";
import { ok, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/warehouses — فهرست انبارها */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const warehouses = await db.warehouse.findMany({
    include: { supplier: { select: { name: true } } },
    orderBy: { isCentral: "desc" },
  });
  return ok({ warehouses });
}
