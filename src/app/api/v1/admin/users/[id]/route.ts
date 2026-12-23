import { db } from "@/lib/db";
import { ok, err, readJson, GUARD_FORBIDDEN, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff } from "@/lib/guard";
import { ROLES } from "@/lib/status";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** PATCH /api/v1/admin/users/{id} — تغییر نقش/فعال‌سازی (فقط مدیر کل — بخش ۳ سند) */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role !== "ADMIN") return err("FORBIDDEN", "تغییر نقش‌ها فقط با مدیر کل", 403);
  const body = await readJson<{ role?: string; isActive?: boolean }>(req);
  const target = await db.user.findUnique({ where: { id } });
  if (!target) return ERR_NOT_FOUND("کاربر یافت نشد");
  if (body?.role && !ROLES.includes(body.role as never)) return err("BAD_ROLE", "نقش نامعتبر است");
  const updated = await db.user.update({
    where: { id },
    data: { role: body?.role, isActive: body?.isActive },
  });
  await logAudit({
    action: "USER_UPDATE", entity: "user", entityId: id,
    before: { role: target.role, isActive: target.isActive },
    after: { role: updated.role, isActive: updated.isActive },
  });
  return ok({ user: { id: updated.id, role: updated.role, isActive: updated.isActive } });
}
