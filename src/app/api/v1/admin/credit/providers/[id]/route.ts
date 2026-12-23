import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * PATCH /api/v1/admin/credit/providers/{id} — فعال/غیرفعال‌سازی اعتباردهنده
 * طبق سند: تا پیش از قرارداد و تست sandbox، شریک فعال نمی‌شود
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return GUARD_FORBIDDEN();
  const body = await readJson<{ active?: boolean; note?: string; webhookSecretSet?: boolean }>(req);
  const p = await db.creditProvider.findUnique({ where: { id } });
  if (!p) return ERR_NOT_FOUND("اعتباردهنده یافت نشد");
  const updated = await db.creditProvider.update({
    where: { id },
    data: { active: body?.active, note: body?.note },
  });
  await logAudit({
    action: "CREDIT_PROVIDER_UPDATE", entity: "credit_provider", entityId: id,
    before: { active: p.active }, after: { active: updated.active },
  });
  return ok({ provider: { id: updated.id, code: updated.code, active: updated.active } });
}
