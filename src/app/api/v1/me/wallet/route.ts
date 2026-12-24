import { db } from "@/lib/db";
import { ok, err } from "@/lib/api";
import { getSessionUser } from "@/lib/session";
import { walletBalance } from "@/lib/wallet";

export const runtime = "nodejs";

/** GET /api/v1/me/wallet — موجودی و گردش کیف پول (دیجی‌پی) */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const [balance, txs] = await Promise.all([
    walletBalance(user.id),
    db.walletTx.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return ok({ balance, txs });
}
