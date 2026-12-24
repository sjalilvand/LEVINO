import { db } from "@/lib/db";
import { ok, err, ERR_NOT_FOUND } from "@/lib/api";
import { getSessionUser, isStaff } from "@/lib/session";
import { CREDIT_STATUS_LABEL } from "@/lib/status";

export const runtime = "nodejs";

/** GET /api/v1/credits/applications/{id} — استعلام وضعیت درخواست اعتبار */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  const app = await db.creditApplication.findUnique({
    where: { id },
    include: {
      provider: { select: { name: true, code: true } },
      plan: { select: { title: true } },
      order: { select: { id: true, code: true, userId: true, status: true, total: true } },
      schedule: { orderBy: { monthNo: "asc" } },
    },
  });
  if (!app) return ERR_NOT_FOUND("درخواست اعتبار یافت نشد");
  if (!user || (app.order.userId !== user.id && !isStaff(user.role))) {
    return err("FORBIDDEN", "دسترسی مجاز نیست", 403);
  }
  return ok({
    application: {
      id: app.id,
      status: app.status,
      statusLabel: CREDIT_STATUS_LABEL[app.status] ?? app.status,
      statusNote: app.statusNote,
      provider: app.provider,
      plan: app.plan,
      months: app.months,
      downPaymentPercent: app.downPaymentPercent,
      financedAmount: app.financedAmount,
      monthlyInstallment: app.monthlyInstallment,
      totalPayable: app.totalPayable,
      externalRef: app.externalRef,
      order: app.order,
      schedule: app.schedule,
    },
  });
}
