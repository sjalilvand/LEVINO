import { db } from "@/lib/db";
import { ok, err } from "@/lib/api";
import { verifyWebhookSignature, ensureWebhookSecret } from "@/lib/gateways/credit";
import { processPartnerEvent, type PartnerEventPayload } from "@/lib/credit-events";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * POST /api/v1/credits/webhook/{providerCode} — وب‌هوک ورودی اعتباردهنده
 * امنیت: امضای HMAC-SHA256 متن خام بدنه با هدر x-levino-signature (timing-safe).
 * این مسیر همان نقطه اتصال واقعی شریک پس از عقد قرارداد است؛ در حالت شبیه‌سازی
 * پنل مدیریت رویداد امضاشده نمونه ارسال می‌کند تا کل مسیر آزموده شود.
 */
export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const raw = await req.text();

  const provider = await db.creditProvider.findFirst({ where: { code } });
  if (!provider) return err("NOT_FOUND", "اعتباردهنده یافت نشد", 404);

  const secret = await ensureWebhookSecret(provider);
  const signature = req.headers.get("x-levino-signature") ?? req.headers.get("x-signature");

  if (!verifyWebhookSignature(raw, signature, secret)) {
    await logAudit({ action: "CREDIT_WEBHOOK_REJECTED", entity: "credit_provider", entityId: provider.id, after: { reason: "invalid signature" } });
    return err("INVALID_SIGNATURE", "امضای وب‌هوک معتبر نیست", 401);
  }

  let payload: PartnerEventPayload;
  try {
    payload = JSON.parse(raw) as PartnerEventPayload;
  } catch {
    return err("BAD_REQUEST", "بدنه JSON نامعتبر است");
  }

  const outcome = await processPartnerEvent(provider.code, payload);
  await logAudit({
    action: outcome.handled ? "CREDIT_WEBHOOK_APPLIED" : "CREDIT_WEBHOOK_IGNORED",
    entity: "credit_provider",
    entityId: provider.id,
    after: { event: outcome.event, applicationId: outcome.applicationId, message: outcome.message },
  });

  return ok(outcome);
}
