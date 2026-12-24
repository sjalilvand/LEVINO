import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireAdmin, GUARD_FORBIDDEN } from "@/lib/guard";
import { requireStaff } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** GET /api/v1/admin/suppliers — فهرست کارخانه‌ها/تأمین‌کنندگان */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const suppliers = await db.supplier.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      users: { include: { user: { select: { phone: true, name: true } } } },
      contracts: true,
      warehouses: true,
      _count: { select: { products: true } },
    },
  });
  return ok({ suppliers });
}

/** POST /api/v1/admin/suppliers — ثبت کارخانه/تأمین‌کننده */
export async function POST(req: Request) {
  const user = await requireAdmin();
  if (!user) return GUARD_FORBIDDEN();
  const body = await readJson<{
    code?: string; name?: string; legalName?: string; phone?: string; email?: string;
    address?: string; website?: string; commissionPercent?: number; settlementPeriodDays?: number; notes?: string;
  }>(req);
  if (!body?.code?.trim() || !body?.name?.trim()) return err("BAD_REQUEST", "کد و نام تأمین‌کننده الزامی است");
  const dup = await db.supplier.findUnique({ where: { code: body.code.trim() } });
  if (dup) return err("DUPLICATE", "کد تأمین‌کننده تکراری است", 409);
  const s = await db.supplier.create({
    data: {
      code: body.code.trim(), name: body.name.trim(), legalName: body.legalName,
      phone: body.phone, email: body.email, address: body.address, website: body.website,
      commissionPercent: body.commissionPercent ?? 0,
      settlementPeriodDays: body.settlementPeriodDays ?? 30,
      notes: body.notes,
    },
  });
  await db.warehouse.create({ data: { name: `انبار ${s.name}`, supplierId: s.id, city: null } });
  await logAudit({ action: "SUPPLIER_CREATE", entity: "supplier", entityId: s.id, after: { code: s.code, name: s.name } });
  return ok({ supplier: { id: s.id, code: s.code } });
}

/** PATCH /api/v1/admin/suppliers/{id} — تعلیق/اصلاح تأمین‌کننده */
export async function PATCH(req: Request) {
  const user = await requireAdmin();
  if (!user) return GUARD_FORBIDDEN();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return err("BAD_REQUEST", "شناسه تأمین‌کننده الزامی است");
  const s = await db.supplier.findUnique({ where: { id } });
  if (!s) return ERR_NOT_FOUND("تأمین‌کننده یافت نشد");
  const body = await readJson<{ status?: string; commissionPercent?: number; settlementPeriodDays?: number; notes?: string; name?: string }>(req);
  const updated = await db.supplier.update({
    where: { id },
    data: {
      status: body?.status === "ACTIVE" || body?.status === "SUSPENDED" ? body.status : undefined,
      commissionPercent: body?.commissionPercent,
      settlementPeriodDays: body?.settlementPeriodDays,
      notes: body?.notes, name: body?.name,
    },
  });
  await logAudit({
    action: "SUPPLIER_UPDATE", entity: "supplier", entityId: id,
    before: { status: s.status, commissionPercent: s.commissionPercent },
    after: { status: updated.status, commissionPercent: updated.commissionPercent },
  });
  return ok({ supplier: { id: updated.id, status: updated.status } });
}
