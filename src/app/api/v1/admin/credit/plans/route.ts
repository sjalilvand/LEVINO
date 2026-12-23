import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { parseTomanToIrr } from "@/lib/money";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** GET /api/v1/admin/credit/plans — طرح‌ها و اعتباردهندگان */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const providers = await db.creditProvider.findMany({
    orderBy: { code: "asc" },
    include: { plans: { orderBy: { priority: "desc" } }, _count: { select: { applications: true } } },
  });
  return ok({ providers });
}

/** POST /api/v1/admin/credit/plans — ایجاد طرح اقساط داده‌محور (بخش ۱۳-۲ سند) */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return GUARD_FORBIDDEN();
  const body = await readJson<{
    providerId?: string; title?: string; minAmount?: string | number; maxAmount?: string | number;
    downPaymentPercent?: number; monthsOptions?: number[]; feePercent?: number;
    serviceFee?: string | number; categoryIds?: string[]; active?: boolean; priority?: number;
  }>(req);
  if (!body?.providerId || !body?.title?.trim()) return err("BAD_REQUEST", "اعتباردهنده و عنوان طرح الزامی است");
  const min = parseTomanToIrr(body.minAmount ?? 0);
  const max = parseTomanToIrr(body.maxAmount ?? 0);
  if (max <= min) return err("BAD_RANGE", "سقف مبلغ باید بیشتر از کف مبلغ باشد");

  const plan = await db.installmentPlan.create({
    data: {
      providerId: body.providerId, title: body.title.trim(),
      minAmount: min, maxAmount: max,
      downPaymentPercent: Math.min(90, Math.max(0, body.downPaymentPercent ?? 0)),
      monthsOptions: JSON.stringify((body.monthsOptions ?? [6, 12]).filter((m) => m > 0)),
      feePercent: Math.max(0, body.feePercent ?? 0),
      serviceFee: body.serviceFee ? parseTomanToIrr(body.serviceFee) : 0n,
      categoryIds: body.categoryIds?.length ? JSON.stringify(body.categoryIds) : null,
      active: body.active ?? true, priority: body.priority ?? 0,
    },
  });
  await logAudit({ action: "PLAN_CREATE", entity: "installment_plan", entityId: plan.id, after: { title: plan.title, feePercent: plan.feePercent } });
  return ok({ plan: { id: plan.id, title: plan.title } });
}

/** PATCH — ویرایش طرح با {id, ...} */
export async function PATCH(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return GUARD_FORBIDDEN();
  const body = await readJson<{ id?: string; title?: string; active?: boolean; feePercent?: number; downPaymentPercent?: number; monthsOptions?: number[]; priority?: number; minAmount?: string | number; maxAmount?: string | number; serviceFee?: string | number }>(req);
  if (!body?.id) return err("BAD_REQUEST", "شناسه طرح الزامی است");
  const plan = await db.installmentPlan.findUnique({ where: { id: body.id } });
  if (!plan) return ERR_NOT_FOUND("طرح یافت نشد");
  const updated = await db.installmentPlan.update({
    where: { id: body.id },
    data: {
      title: body.title,
      active: body.active,
      feePercent: body.feePercent,
      downPaymentPercent: body.downPaymentPercent,
      monthsOptions: body.monthsOptions ? JSON.stringify(body.monthsOptions) : undefined,
      priority: body.priority,
      minAmount: body.minAmount !== undefined ? parseTomanToIrr(body.minAmount) : undefined,
      maxAmount: body.maxAmount !== undefined ? parseTomanToIrr(body.maxAmount) : undefined,
      serviceFee: body.serviceFee !== undefined ? parseTomanToIrr(body.serviceFee) : undefined,
    },
  });
  await logAudit({ action: "PLAN_UPDATE", entity: "installment_plan", entityId: plan.id, before: { feePercent: plan.feePercent, active: plan.active }, after: { feePercent: updated.feePercent, active: updated.active } });
  return ok({ plan: { id: updated.id, title: updated.title, active: updated.active } });
}

/** DELETE — حذف طرح با ?id= */
export async function DELETE(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return GUARD_FORBIDDEN();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return err("BAD_REQUEST", "شناسه طرح الزامی است");
  const used = await db.creditApplication.count({ where: { planId: id } });
  if (used > 0) return err("IN_USE", "این طرح روی درخواست‌های اعتبار استفاده شده؛ فقط غیرفعال کنید", 409);
  await db.installmentPlan.delete({ where: { id } });
  await logAudit({ action: "PLAN_DELETE", entity: "installment_plan", entityId: id });
  return ok({ done: true });
}
