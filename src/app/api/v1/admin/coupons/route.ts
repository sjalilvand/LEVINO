import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { parseTomanToIrr } from "@/lib/money";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** GET /api/v1/admin/coupons */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const coupons = await db.coupon.findMany({ orderBy: { createdAt: "desc" } });
  return ok({ coupons });
}

/** POST /api/v1/admin/coupons — کد تخفیف درصدی/مبلغی با سقف و حداقل سبد (بخش ۱۲ سند) */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return GUARD_FORBIDDEN();
  const body = await readJson<{
    code?: string; type?: string; value?: number; minCart?: string | number;
    maxDiscount?: string | number; startsAt?: string; expiresAt?: string; usageLimit?: number; active?: boolean;
  }>(req);
  if (!body?.code?.trim() || !body?.value || !["PERCENT", "AMOUNT"].includes(body.type ?? "")) {
    return err("BAD_REQUEST", "کد، نوع و مقدار تخفیف الزامی است");
  }
  if (body.type === "PERCENT" && (body.value < 1 || body.value > 90)) return err("BAD_VALUE", "درصد تخفیف باید بین ۱ تا ۹۰ باشد");
  const dup = await db.coupon.findUnique({ where: { code: body.code.trim().toUpperCase() } });
  if (dup) return err("DUPLICATE", "این کد قبلاً ثبت شده است", 409);
  const c = await db.coupon.create({
    data: {
      code: body.code.trim().toUpperCase(), type: body.type!, value: body.value,
      minCart: body.minCart ? parseTomanToIrr(body.minCart) : 0n,
      maxDiscount: body.maxDiscount ? parseTomanToIrr(body.maxDiscount) : null,
      startsAt: body.startsAt ? new Date(body.startsAt) : new Date(),
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      usageLimit: body.usageLimit, active: body.active ?? true,
    },
  });
  await logAudit({ action: "COUPON_CREATE", entity: "coupon", entityId: c.id, after: { code: c.code, type: c.type, value: c.value } });
  return ok({ coupon: { id: c.id, code: c.code } });
}

/** PATCH — ویرایش کوپن با {id, ...} */
export async function PATCH(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return GUARD_FORBIDDEN();
  const body = await readJson<{ id?: string; active?: boolean; value?: number; expiresAt?: string; usageLimit?: number; maxDiscount?: string | number }>(req);
  if (!body?.id) return err("BAD_REQUEST", "شناسه کوپن الزامی است");
  const before = await db.coupon.findUnique({ where: { id: body.id } });
  if (!before) return err("NOT_FOUND", "کوپن یافت نشد", 404);
  const updated = await db.coupon.update({
    where: { id: body.id },
    data: {
      active: body.active, value: body.value, expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
      usageLimit: body.usageLimit,
      maxDiscount: body.maxDiscount !== undefined ? parseTomanToIrr(body.maxDiscount) : undefined,
    },
  });
  await logAudit({ action: "COUPON_UPDATE", entity: "coupon", entityId: body.id, before: { active: before.active, value: before.value }, after: { active: updated.active, value: updated.value } });
  return ok({ coupon: { id: updated.id, active: updated.active } });
}

/** DELETE — حذف کوپن با ?id= */
export async function DELETE(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  if (user.role === "SUPPLIER") return GUARD_FORBIDDEN();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return err("BAD_REQUEST", "شناسه کوپن الزامی است");
  const used = await db.order.count({ where: { couponCode: (await db.coupon.findUnique({ where: { id } }))?.code } });
  if (used > 0) return err("IN_USE", "این کد روی سفارش‌ها استفاده شده؛ فقط غیرفعال کنید", 409);
  await db.coupon.delete({ where: { id } });
  await logAudit({ action: "COUPON_DELETE", entity: "coupon", entityId: id });
  return ok({ done: true });
}
