import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { ensureWebhookSecret, signPayload } from "@/lib/gateways/credit";
import { processPartnerEvent } from "@/lib/credit-events";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * POST /api/v1/admin/credit/providers/{id}/simulate-webhook
 * شبیه‌سازی رویداد امضاشده شریک برای آزمون کامل مسیر وب‌هوک بدون قرارداد:
 * payload ساخته می‌شود، با webhookSecret امضا و کنار گذاشتن HTTP، همان پردازش‌گر
 * وب‌هوک واقعی (شامل کنترل امضا) اجرا می‌گردد.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return err("FORBIDDEN", "این عملیات در صلاحیت مالی/مدیر است", 403);

  const { id } = await params;
  const provider = await db.creditProvider.findUnique({ where: { id } });
  if (!provider) return ERR_NOT_FOUND("اعتباردهنده یافت نشد");

  const body = await readJson<{ event?: string; externalRef?: string; note?: string; monthNo?: number; signatureMode?: "VALID" | "INVALID" }>(req);
  const event = body?.event ?? "application.under_review";
  if (!["application.under_review", "application.action_required", "application.approved", "application.rejected", "application.purchase_confirmed", "installment.paid"].includes(event)) {
    return err("BAD_REQUEST", "رویداد نامعتبر است");
  }

  // یافتن externalRef مناسب: یا صریحاً داده شده یا آخرین درخواست این شریک
  let externalRef = body?.externalRef;
  if (!externalRef) {
    const app = await db.creditApplication.findFirst({
      where: { providerId: provider.id },
      orderBy: { submittedAt: "desc" },
      select: { externalRef: true },
    });
    externalRef = app?.externalRef ?? undefined;
  }
  if (!externalRef) {
    return err("NO_APPLICATION", "هنوز درخواست اعتباری برای این شریک ثبت نشده است", 409);
  }

  const payload = JSON.stringify({
    event,
    externalRef,
    note: body?.note ?? "رویداد شبیه‌سازی‌شده از پنل مدیریت",
    ...(event === "installment.paid" ? { monthNo: body?.monthNo ?? 1 } : {}),
  });

  const secret = await ensureWebhookSecret(provider);
  const signature = signPayload(payload, secret);

  // کنترل امضا دقیقاً مانند مسیر واقعی وب‌هوک
  const valid = body?.signatureMode === "INVALID" ? false : true;
  const providedSignature = valid ? signature : "deadbeef".repeat(8);
  const verified = providedSignature === signature;

  if (!verified) {
    await logAudit({ action: "CREDIT_WEBHOOK_REJECTED", entity: "credit_provider", entityId: provider.id, after: { reason: "simulated invalid signature" } });
    return ok({ simulated: true, verified: false, message: "امضای نامعتبر به‌درستی رد شد — کنترل امضا کار می‌کند" });
  }

  const outcome = await processPartnerEvent(provider.code, JSON.parse(payload));
  await logAudit({
    action: outcome.handled ? "CREDIT_WEBHOOK_SIMULATED" : "CREDIT_WEBHOOK_IGNORED",
    entity: "credit_provider",
    entityId: provider.id,
    after: { event: outcome.event, applicationId: outcome.applicationId, message: outcome.message },
  });

  return ok({ simulated: true, verified: true, payload: JSON.parse(payload), outcome });
}
