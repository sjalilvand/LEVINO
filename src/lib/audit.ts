import { db } from "./db";
import { clientIp } from "./api";
import { sj } from "./serialize";
import { getSessionUser } from "./session";

export type AuditInput = {
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  userId?: string | null;
  userPhone?: string | null;
  ip?: string | null;
};

/**
 * ثبت رخداد در Audit Log (بخش‌های ۲۱ و ۲۲ سند):
 * تغییر قیمت، موجودی، سفارش، پرداخت، تخفیف، مرجوعی و حساب تسویه
 */
export async function logAudit(input: AuditInput): Promise<void> {
  let user = input.userId ?? null;
  let phone = input.userPhone ?? null;
  if (!user) {
    try {
      const s = await getSessionUser();
      if (s) { user = s.id; phone = s.phone; }
    } catch {
      // خارج از درخواست HTTP
    }
  }
  const json = (v: unknown) => (v === undefined || v === null ? null : JSON.stringify(sj(v)));
  await db.auditLog.create({
    data: {
      userId: user,
      userPhone: phone,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ?? null,
      before: json(input.before),
      after: json(input.after),
      ip: input.ip ?? null,
    },
  });
}
