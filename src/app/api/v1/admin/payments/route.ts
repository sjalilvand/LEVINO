import { db } from "@/lib/db";
import { ok, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/payments — فهرست پرداخت‌ها */
export async function GET(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const sp = new URL(req.url).searchParams;
  const status = sp.get("status");
  const payments = await db.payment.findMany({
    where: { status: status || undefined },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      order: { select: { code: true, method: true, status: true } },
      refunds: true,
    },
  });
  return ok({ payments });
}
