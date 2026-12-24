import { db } from "@/lib/db";
import { ok, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { partnerHealthCheck } from "@/lib/gateways/credit";

export const runtime = "nodejs";

/** GET /api/v1/admin/credit/providers/{id}/health — کنترل سلامت اتصال شریک (ROADMAP فاز ۴) */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();

  const { id } = await params;
  const provider = await db.creditProvider.findUnique({ where: { id } });
  if (!provider) return ERR_NOT_FOUND("اعتباردهنده یافت نشد");

  const health = await partnerHealthCheck(provider);
  return ok({ provider: { id: provider.id, code: provider.code, name: provider.name, active: provider.active }, health });
}
