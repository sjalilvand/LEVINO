import { db } from "@/lib/db";
import { ok, ERR_NOT_FOUND, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/imports/{jobId} — وضعیت و نتیجه ورود گروهی */
export async function GET(_req: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const { jobId } = await params;
  const job = await db.importJob.findUnique({
    where: { id: jobId },
    include: { rows: { orderBy: { rowNo: "asc" }, take: 200 } },
  });
  if (!job) return ERR_NOT_FOUND("کار ورود یافت نشد");
  return ok({ job });
}
