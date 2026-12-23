import { db } from "@/lib/db";
import { ok, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/imports — تاریخچه کارهای ورود گروهی */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const jobs = await db.importJob.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return ok({ jobs });
}
