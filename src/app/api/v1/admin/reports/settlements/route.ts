import { db } from "@/lib/db";
import { ok, GUARD_FORBIDDEN } from "@/lib/api";
import { requireStaff } from "@/lib/guard";

export const runtime = "nodejs";

/** GET /api/v1/admin/reports/settlements — گزارش تسویه و مغایرت (بخش ۱۷-۱ سند) */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();

  const settlements = await db.settlement.findMany({
    orderBy: { createdAt: "desc" },
    include: { payment: { select: { id: true, provider: true, method: true, status: true } } },
  });

  const byProvider = new Map<string, { expected: bigint; pending: number; discrepancy: number; complete: number }>();
  for (const s of settlements) {
    const agg = byProvider.get(s.providerRef) ?? { expected: 0n, pending: 0, discrepancy: 0, complete: 0 };
    agg.expected += s.expectedAmount;
    if (s.status === "PENDING" || s.status === "PARTIAL") agg.pending++;
    else if (s.status === "DISCREPANCY") agg.discrepancy++;
    else if (s.status === "COMPLETE") agg.complete++;
    byProvider.set(s.providerRef, agg);
  }

  return ok({
    settlements: settlements.slice(0, 100),
    byProvider: [...byProvider.entries()].map(([providerRef, agg]) => ({ providerRef, ...agg })),
  });
}

/** POST — ثبت نتیجه مغایرت‌گیری: {id, settledAmount, status} */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const { readJson, err } = await import("@/lib/api");
  const { logAudit } = await import("@/lib/audit");
  const { parseTomanToIrr } = await import("@/lib/money");
  const body = await readJson<{ id?: string; settledAmount?: string | number; status?: string; note?: string }>(req);
  if (!body?.id) return err("BAD_REQUEST", "شناسه تسویه الزامی است");
  const s = await db.settlement.findUnique({ where: { id: body.id } });
  if (!s) return err("NOT_FOUND", "تسویه یافت نشد", 404);
  const updated = await db.settlement.update({
    where: { id: body.id },
    data: {
      settledAmount: body.settledAmount !== undefined ? parseTomanToIrr(body.settledAmount) : undefined,
      status: body.status,
      note: body.note,
      settledAt: body.status === "COMPLETE" ? new Date() : undefined,
    },
  });
  if (updated.settledAmount !== null && updated.settledAmount < updated.expectedAmount && updated.status !== "DISCREPANCY") {
    await db.settlement.update({ where: { id: body.id }, data: { status: "PARTIAL" } });
  }
  await logAudit({ action: "SETTLEMENT_UPDATE", entity: "settlement", entityId: body.id, before: { status: s.status }, after: { status: updated.status } });
  return ok({ settlement: { id: updated.id, status: updated.status } });
}
