import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/reviews?status=PENDING — فهرست نظرات برای تعدیل */
export async function GET(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const url = new URL(req.url);
  const status = url.searchParams.get("status") ?? "PENDING";
  const where = status === "ALL" ? {} : { status };
  const [reviews, counts] = await Promise.all([
    db.review.findMany({
      where,
      include: {
        user: { select: { name: true, phone: true } },
        product: { select: { sku: true, nameFa: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    db.review.groupBy({ by: ["status"], _count: true }),
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c._count]));
  return ok({ reviews, counts: { pending: byStatus["PENDING"] ?? 0, approved: byStatus["APPROVED"] ?? 0, rejected: byStatus["REJECTED"] ?? 0 } });
}

/** POST — تغییر وضعیت دسته‌ای {ids:[], action:"approve"|"reject"} */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const body = await readJson<{ ids?: string[]; action?: string }>(req);
  const ids = body?.ids ?? [];
  const action = body?.action;
  if (!ids.length || !["approve", "reject"].includes(action ?? ""))
    return err("BAD_REQUEST", "شناسه‌ها و اقدام الزامی است");
  const status = action === "approve" ? "APPROVED" : "REJECTED";
  const res = await db.review.updateMany({
    where: { id: { in: ids }, status: "PENDING" },
    data: { status, approvedAt: action === "approve" ? new Date() : null },
  });
  return ok({ updated: res.count });
}
