import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { getSessionUser, isStaff } from "@/lib/session";
import { CREDIT_STATUS_LABEL } from "@/lib/status";
import { calcInstallment } from "@/lib/installment";
import { submitToPartner } from "@/lib/gateways/credit";

export const runtime = "nodejs";

/** POST /api/v1/credits/{provider}/applications — ثبت/به‌روزرسانی درخواست اعتبار سفارش اقساطی */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const body = await readJson<{ orderId?: string; planId?: string; months?: number; downPaymentPercent?: number; nationalId?: string }>(req);
  if (!body?.orderId) return err("BAD_REQUEST", "شناسه سفارش الزامی است");

  const order = await db.order.findUnique({ where: { id: body.orderId } });
  if (!order) return ERR_NOT_FOUND("سفارش یافت نشد");
  if (order.userId !== user.id && !isStaff(user.role)) return err("FORBIDDEN", "دسترسی مجاز نیست", 403);
  if (order.method !== "INSTALLMENT") return err("BAD_ORDER", "این سفارش اقساطی نیست", 409);

  const prov = await db.creditProvider.findFirst({ where: { code: provider, active: true } });
  if (!prov) return err("PROVIDER_INACTIVE", "این اعتباردهنده فعال نیست (نیازمند قرارداد)", 409);

  const planId = body.planId ?? order.planId;
  if (!planId) return err("PLAN_REQUIRED", "طرح اقساط مشخص نیست");
  const plan = await db.installmentPlan.findUnique({ where: { id: planId } });
  if (!plan || plan.providerId !== prov.id) return err("PLAN_MISMATCH", "طرح متعلق به این اعتباردهنده نیست", 409);

  const months = Math.floor(Number(body.months ?? JSON.parse(plan.monthsOptions || "[12]")[0]));
  const opts = JSON.parse(plan.monthsOptions || "[]") as number[];
  if (!opts.includes(months)) return err("PLAN_MONTHS", "تعداد اقساط مجاز نیست", 409);
  const dp = Math.min(90, Math.max(plan.downPaymentPercent, Math.floor(Number(body.downPaymentPercent ?? plan.downPaymentPercent))));
  const q = calcInstallment(order.total, { months, downPaymentPercent: dp, feePercent: plan.feePercent, serviceFee: plan.serviceFee });

  const existing = await db.creditApplication.findUnique({ where: { orderId: order.id } });
  if (!existing) return err("NOT_FOUND", "درخواست اعتبار یافت نشد", 404);
  if (!["SUBMITTED", "UNDER_REVIEW", "ACTION_REQUIRED"].includes(existing.status)) {
    return err("BAD_STATE", "وضعیت درخواست اعتبار اجازه ویرایش نمی‌دهد", 409);
  }

  const updated = await db.creditApplication.update({
    where: { id: existing.id },
    data: {
      planId, months, downPaymentPercent: dp,
      financedAmount: q.financed, monthlyInstallment: q.monthly, totalPayable: q.totalPayable,
      nationalId: body.nationalId ?? null,
      status: "SUBMITTED", statusNote: "درخواست به شریک ارسال شد",
    },
  });

  // ارسال/به‌روزرسانی نزد شریک از طریق آداپتور (SIMULATION | LIVE پس از قرارداد)
  let partnerMessage = "درخواست به شریک ارسال شد";
  try {
    const sent = await submitToPartner(prov, updated, { code: order.code, total: order.total });
    partnerMessage = sent.message;
    await db.creditApplication.update({
      where: { id: existing.id },
      data: { externalRef: sent.externalRef ?? updated.externalRef, statusNote: partnerMessage },
    });
  } catch (e) {
    partnerMessage = `خطا در ارسال به شریک: ${(e as Error).message}`;
    await db.creditApplication.update({
      where: { id: existing.id },
      data: { status: "ACTION_REQUIRED", statusNote: partnerMessage },
    });
    return err("PARTNER_ERROR", partnerMessage, 502);
  }

  return ok({
    application: { id: existing.id, status: "SUBMITTED", label: CREDIT_STATUS_LABEL["SUBMITTED"], monthly: q.monthly, totalPayable: q.totalPayable, partnerMessage },
  });
}
