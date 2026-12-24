import { db } from "@/lib/db";
import { ok, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/audit — لاگ ممیزی (بخش ۲۱ سند) */
export async function GET(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const sp = new URL(req.url).searchParams;
  const action = sp.get("action")?.trim();
  const entity = sp.get("entity")?.trim();
  const logs = await db.auditLog.findMany({
    where: { action: action || undefined, entity: entity || undefined },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return ok({ logs });
}
