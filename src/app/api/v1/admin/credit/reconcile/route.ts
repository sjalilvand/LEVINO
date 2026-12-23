import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { reconcileWithPartner } from "@/lib/gateways/credit";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * POST /api/v1/admin/credit/reconcile — تطبیق اقساط و تسویه با شریک (ROADMAP فاز ۴)
 * body: { providerId }
 */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return err("FORBIDDEN", "تطبیق مالی در صلاحیت مالی/مدیر است", 403);

  const body = await readJson<{ providerId?: string }>(req);
  if (!body?.providerId) return err("BAD_REQUEST", "شناسه اعتباردهنده الزامی است");

  const provider = await db.creditProvider.findUnique({ where: { id: body.providerId } });
  if (!provider) return err("NOT_FOUND", "اعتباردهنده یافت نشد", 404);

  const r = await reconcileWithPartner(provider);
  await db.reconciliationRun.create({
    data: {
      scope: `CREDIT:${provider.code}`,
      findings: JSON.stringify(r.findings),
    },
  });
  await logAudit({ action: "CREDIT_RECONCILE", entity: "credit_provider", entityId: provider.id, after: { message: r.message } });

  return ok({ provider: provider.code, mode: r.mode, ok: r.ok, message: r.message, findings: r.findings });
}
