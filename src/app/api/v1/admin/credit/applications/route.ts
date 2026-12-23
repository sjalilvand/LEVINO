import { db } from "@/lib/db";
import { ok, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/credit/applications — فهرست درخواست‌های اعتبار */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const applications = await db.creditApplication.findMany({
    orderBy: { submittedAt: "desc" },
    include: {
      provider: { select: { name: true, code: true } },
      plan: { select: { title: true } },
      order: { select: { code: true, status: true, total: true } },
      schedule: { orderBy: { monthNo: "asc" } },
    },
  });
  return ok({ applications });
}
