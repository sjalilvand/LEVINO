import { db } from "@/lib/db";
import { ok, ERR_NOT_FOUND } from "@/lib/api";
import { getGatewayConfig } from "@/lib/gateways/zarinpal";

export const runtime = "nodejs";

/** GET /api/v1/payments/intent/{token} — اطلاعات پرداخت برای صفحه درگاه آزمایشی */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const payment = await db.payment.findUnique({
    where: { intentToken: token },
    include: { order: { select: { code: true, total: true, city: true } } },
  });
  if (!payment) return ERR_NOT_FOUND("پرداخت یافت نشد");
  const cfg = await getGatewayConfig();
  return ok({
    intentToken: payment.intentToken,
    provider: payment.provider,
    amount: payment.amount,
    status: payment.status,
    orderCode: payment.order?.code,
    mode: cfg.mode,
  });
}
