import { db } from "@/lib/db";
import { ok, err, readJson, ERR_NOT_FOUND } from "@/lib/api";
import { requireStaff, GUARD_FORBIDDEN } from "@/lib/guard";
import { parseTomanToIrr, formatToman } from "@/lib/money";
import { addWalletTx } from "@/lib/wallet";
import { notifyUser } from "@/lib/notify";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

/**
 * POST /api/v1/admin/users/{id}/wallet — شارژ/اصلاح کیف پول کاربر (دیجی‌پی)
 * body: { amountToman: number, note?: string } — مثبت شارژ، منفی اصلاح کسر
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff();
  if (!staff) return GUARD_FORBIDDEN();
  const { id } = await params;
  const target = await db.user.findUnique({ where: { id } });
  if (!target) return ERR_NOT_FOUND("کاربر یافت نشد");

  const body = await readJson<{ amountToman?: string | number; note?: string }>(req);
  let amount: bigint;
  try {
    amount = parseTomanToIrr(body?.amountToman ?? 0);
  } catch {
    return err("BAD_AMOUNT", "مبلغ نامعتبر است");
  }
  if (amount === 0n) return err("BAD_AMOUNT", "مبلغ باید غیرصفر باشد");

  const isCharge = amount > 0n;
  await addWalletTx({
    userId: target.id,
    amount: isCharge ? amount : -amount,
    type: isCharge ? "CHARGE" : "ADJUST",
    refType: "ADMIN",
    refId: staff.id,
    note: body?.note ?? (isCharge ? "شارژ کیف پول توسط پشتیبانی" : "اصلاح کیف پول توسط پشتیبانی"),
  });
  await notifyUser(
    target.id, "WALLET",
    isCharge ? "کیف پول شما شارژ شد" : "اصلاح کیف پول انجام شد",
    `${isCharge ? "مبلغ" : "کسر"} ${formatToman(amount)} در کیف پول شما ثبت شد.`,
    "/account/wallet"
  );
  await logAudit({
    action: isCharge ? "WALLET_CHARGE" : "WALLET_ADJUST",
    entity: "user", entityId: target.id,
    after: { amount: amount.toString() }, userId: staff.id,
  });
  return ok({ done: true, amount });
}
