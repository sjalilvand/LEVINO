import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/** GET /api/v1/admin/installations — برنامه نصب‌ها */
export async function GET() {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const installations = await db.installation.findMany({
    orderBy: { scheduledAt: "desc" },
    include: { order: { select: { code: true, city: true, status: true } } },
  });
  return ok({ installations });
}

/** POST /api/v1/admin/installations — ثبت برنامه نصب (بخش ۱۶ سند) */
export async function POST(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const body = await readJson<{ orderId?: string; technicianName?: string; scheduledAt?: string; fee?: number }>(req);
  if (!body?.orderId || !body?.technicianName?.trim()) return err("BAD_REQUEST", "سفارش و نام تکنسین الزامی است");
  const order = await db.order.findUnique({ where: { id: body.orderId } });
  if (!order) return ERR_NOT_FOUND("سفارش یافت نشد");
  const inst = await db.installation.create({
    data: {
      orderId: body.orderId,
      technicianName: body.technicianName.trim(),
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : new Date(Date.now() + 2 * 86400000),
      fee: body.fee ? BigInt(Math.round(body.fee * 10)) : null,
    },
  });
  await logAudit({ action: "INSTALL_SCHEDULE", entity: "installation", entityId: inst.id, after: { orderId: body.orderId } });
  return ok({ installation: { id: inst.id } });
}

/** PATCH — ثبت نتیجه نصب: {id, serialNumber, checklist, customerSigned, status} */
export async function PATCH(req: Request) {
  const user = await requireStaff();
  if (!user) return GUARD_FORBIDDEN();
  const body = await readJson<{
    id?: string; serialNumber?: string; checklist?: string[]; customerSigned?: boolean; status?: string; note?: string;
  }>(req);
  if (!body?.id) return err("BAD_REQUEST", "شناسه نصب الزامی است");
  const inst = await db.installation.findUnique({ where: { id: body.id } });
  if (!inst) return ERR_NOT_FOUND("رکورد نصب یافت نشد");
  const updated = await db.installation.update({
    where: { id: body.id },
    data: {
      serialNumber: body.serialNumber,
      checklist: body.checklist ? JSON.stringify(body.checklist) : undefined,
      customerSigned: body.customerSigned,
      status: body.status === "DONE" || body.status === "FAILED" || body.status === "PENDING" ? body.status : undefined,
      doneAt: body.status === "DONE" ? new Date() : undefined,
    },
  });
  await logAudit({
    action: "INSTALL_DONE", entity: "installation", entityId: body.id,
    before: { status: inst.status }, after: { status: updated.status, serial: updated.serialNumber },
  });
  return ok({ installation: { id: updated.id, status: updated.status } });
}
