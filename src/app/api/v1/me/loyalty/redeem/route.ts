import { ok, err, readJson } from "@/lib/api";
import { getSessionUser } from "@/lib/session";
import { redeemPoints, MIN_REDEEM_POINTS } from "@/lib/loyalty";

export const runtime = "nodejs";

/** POST /api/v1/me/loyalty/redeem — تبدیل امتیاز به کد تخفیف شخصی */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const body = await readJson<{ points?: number }>(req);
  try {
    const r = await redeemPoints(user.id, Number(body?.points ?? 0));
    return ok({ code: r.code, valueIrr: r.valueIrr, message: "کد تخفیف ساخته شد و در صفحه کدهای تخفیف شما فعال است" });
  } catch (e) {
    return err("REDEEM_FAILED", (e as Error).message, 400, { minRedeem: MIN_REDEEM_POINTS });
  }
}
