import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { fetchUnverifiedAuthorities, getGatewayConfig } from "@/lib/gateways/zarinpal";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * POST /api/v1/admin/payments/unverified — استعلام تراکنش‌های نامشخص (بخش ۱۵ سند)
 * body: { action?: "LIST" | "SYNC" }
 *   LIST: فهرست Authority های باز نزد درگاه
 *   SYNC: برای پرداخت‌های UNKNOWN این فروشگاه که Authority آن‌ها در فهرست درگاه است، Verify مجدد انجام می‌شود
 */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return err("FORBIDDEN", "استعلام پرداخت در صلاحیت مالی است", 403);

  const body = await readJson<{ action?: "LIST" | "SYNC" }>(req);
  const action = body?.action === "SYNC" ? "SYNC" : "LIST";

  const list = await fetchUnverifiedAuthorities();
  if (!list.ok) return err("GATEWAY_ERROR", list.message ?? "استعلام از درگاه ناموفق بود", 502);

  const cfg = await getGatewayConfig();
  if (action === "LIST" || cfg.mode === "SIMULATION") {
    return ok({ mode: cfg.mode, action, authorities: list.authorities, message: list.message });
  }

  // SYNC: پرداخت‌های نامشخص این فروشگاه که Authority شان نزد درگاه باز است
  const targets = await db.payment.findMany({
    where: { provider: "ZARINPAL", status: "UNKNOWN", authority: { in: list.authorities } },
    include: { order: true },
  });

  const results: { paymentId: string; authority: string; status: string; message?: string }[] = [];
  for (const p of targets) {
    // Verify مجدد از طریق callback مشترک (idempotency و تطبیق مبلغ همان‌جا انجام می‌شود)
    const { handleCallbackShared } = await import("@/lib/payments-flow");
    const res = await handleCallbackShared({ intentToken: p.intentToken, result: "OK" });
    results.push({
      paymentId: p.id,
      authority: p.authority ?? "",
      status: res.outcome?.status ?? "FAILED",
      message: res.outcome?.message ?? res.error?.message,
    });
  }

  await logAudit({ action: "PAYMENT_UNVERIFIED_SYNC", entity: "payment", after: { count: results.length } });
  return ok({ mode: cfg.mode, action, authorities: list.authorities, synced: results });
}
