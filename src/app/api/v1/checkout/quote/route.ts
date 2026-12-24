import { db } from "@/lib/db";
import { ok, err, readJson } from "@/lib/api";
import { getOrCreateCart, cartPayload } from "@/lib/cart";
import { buildQuote } from "@/lib/pricing";
import { calcInstallment, planAllowsAmount } from "@/lib/installment";
import { getSessionUser } from "@/lib/session";
import { walletBalance } from "@/lib/wallet";

export const runtime = "nodejs";

/**
 * POST /api/v1/checkout/quote — پیش‌فاکتور (بخش ۱۲ و ۲۰ سند)
 * کنترل قیمت و موجودی پیش از نهایی‌سازی سفارش + پیش‌نمایش اقساط + پیش‌نمایش کیف پول
 */
export async function POST(req: Request) {
  const body = await readJson<{
    items?: { productId: string; qty: number }[];
    couponCode?: string;
    shippingMethod?: "NORMAL" | "CARGO" | "PICKUP";
    planId?: string;
    months?: number;
    downPaymentPercent?: number;
    useWallet?: boolean;
  }>(req);

  const user = await getSessionUser();
  let items = body?.items;
  if (!items || items.length === 0) {
    const { cart } = await getOrCreateCart(req);
    const payload = await cartPayload(cart.id);
    items = payload.items.map((i) => ({ productId: i.productId, qty: i.qty }));
    if (items.length === 0) return ok({ empty: true, items: [], subtotal: 0, discount: 0, shipping: 0, total: 0 });
  }

  const quote = await buildQuote(items, { couponCode: body?.couponCode, shippingMethod: body?.shippingMethod, userId: user?.id ?? null });

  // پیش‌نمایش مصرف کیف پول (فقط نقدی — دیجی‌پی)
  let walletUsed = 0n;
  let walletBalanceNow = 0n;
  if (body?.useWallet && user && quote.total > 0n) {
    walletBalanceNow = await walletBalance(user.id);
    walletUsed = walletBalanceNow > quote.total ? quote.total : walletBalanceNow;
  }

  // پیش‌نمایش اقساط در صورت انتخاب طرح
  let installment = null;
  if (body?.planId && quote.total > 0n) {
    const plan = await db.installmentPlan.findUnique({ where: { id: body.planId }, include: { provider: true } });
    if (plan && plan.active && plan.provider.active && planAllowsAmount(plan, quote.total)) {
      const months = body?.months ?? JSON.parse(plan.monthsOptions || "[12]")[0];
      const opts = JSON.parse(plan.monthsOptions || "[]") as number[];
      if (opts.includes(months)) {
        const q = calcInstallment(quote.total, {
          months,
          downPaymentPercent: body?.downPaymentPercent ?? plan.downPaymentPercent,
          feePercent: plan.feePercent,
          serviceFee: plan.serviceFee,
        });
        installment = q;
      }
    }
  }

  return ok({ ...quote, installment, walletUsed, walletBalance: walletBalanceNow, payable: quote.total - walletUsed });
}
