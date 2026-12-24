import { db } from "./db";

// کیف پول الکترونیکی (دیجی‌پی) — موجودی = مجموع تراکنش‌ها؛ واحد ریال

export type WalletTxType = "CHARGE" | "SPEND" | "REFUND" | "ADJUST";

/** موجودی فعلی کیف پول کاربر (ریال) */
export async function walletBalance(userId: string): Promise<bigint> {
  const agg = await db.walletTx.aggregate({ where: { userId }, _sum: { amount: true } });
  return agg._sum.amount ?? 0n;
}

/** ثبت تراکنش کیف پول — مقدار مثبت شارژ، منفی هزینه */
export async function addWalletTx(input: {
  userId: string;
  amount: bigint;
  type: WalletTxType;
  refType?: string;
  refId?: string;
  note?: string;
}): Promise<void> {
  await db.walletTx.create({
    data: {
      userId: input.userId,
      amount: input.amount,
      type: input.type,
      refType: input.refType ?? null,
      refId: input.refId ?? null,
      note: input.note ?? null,
    },
  });
}
