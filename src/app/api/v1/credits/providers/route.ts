import { db } from "@/lib/db";
import { ok } from "@/lib/api";

export const runtime = "nodejs";

/** GET /api/v1/credits/providers — اعتباردهندگان فعال و طرح‌های اقساط (بخش ۱۴ سند) */
export async function GET() {
  const providers = await db.creditProvider.findMany({
    where: { active: true },
    include: { plans: { where: { active: true }, orderBy: { priority: "desc" } } },
  });
  return ok({
    providers: providers.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      note: p.note,
      plans: p.plans.map((pl) => ({
        id: pl.id,
        title: pl.title,
        minAmount: pl.minAmount,
        maxAmount: pl.maxAmount,
        downPaymentPercent: pl.downPaymentPercent,
        monthsOptions: JSON.parse(pl.monthsOptions || "[]") as number[],
        feePercent: pl.feePercent,
        serviceFee: pl.serviceFee,
      })),
    })),
  });
}
