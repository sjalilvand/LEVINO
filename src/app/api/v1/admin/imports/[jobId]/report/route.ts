import { db } from "@/lib/db";
import { GUARD_FORBIDDEN, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff } from "@/lib/guard";
import { toCsv } from "@/lib/csv";

export const runtime = "nodejs";

/** GET /api/v1/admin/imports/{jobId}/report — دانلود گزارش خطا به‌صورت CSV */
export async function GET(_req: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const { jobId } = await params;
  const job = await db.importJob.findUnique({ where: { id: jobId }, include: { rows: { orderBy: { rowNo: "asc" } } } });
  if (!job) return ERR_NOT_FOUND("کار ورود یافت نشد");

  const rows = [
    ["row_no", "sku", "status", "message", "raw_data"],
    ...job.rows.map((r) => [r.rowNo, r.sku ?? "", r.status, r.message ?? "", r.data ?? ""]),
  ];
  const csv = toCsv(rows);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="levino-import-${job.id}.csv"`,
    },
  });
}
