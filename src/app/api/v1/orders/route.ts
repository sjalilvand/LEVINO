import { db } from "@/lib/db";
import { ok, err, readJson, clientIp } from "@/lib/api";
import { getOrCreateCart, cartPayload } from "@/lib/cart";
import { buildQuote } from "@/lib/pricing";
import { calcInstallment, planAllowsAmount } from "@/lib/installment";
import { reserveStock } from "@/lib/stock";
import { getSessionUser } from "@/lib/session";
import { ORDER_STATUS } from "@/lib/status";
import { logAudit } from "@/lib/audit";
import { randomBytes } from "crypto";
import { startGatewayPayment, resolveOrigin } from "@/lib/gateways/zarinpal";
import { submitToPartner } from "@/lib/gateways/credit";
import { walletBalance, addWalletTx } from "@/lib/wallet";
import { awardLoyaltyForOrder } from "@/lib/loyalty";
import { notifyUser } from "@/lib/notify";

export const runtime = "nodejs";

type Body = {
  address?: { title?: string; province?: string; city?: string; line?: string; postalCode?: string; receiverName?: string; receiverPhone?: string };
  shippingMethod?: "NORMAL" | "CARGO" | "PICKUP";
  couponCode?: string;
  method?: "CASH" | "INSTALLMENT";
  planId?: string;
  months?: number;
  downPaymentPercent?: number;
  useWallet?: boolean;
  note?: string;
};

function nextOrderCode(count: number): string {
  return `LEV-${1000 + count + 1}`;
}

function newIntentToken(): string {
  return randomBytes(24).toString("hex");
}

/**
 * POST /api/v1/orders — ثبت سفارش (نقدی یا اقساطی)
 * قیمت و موجودی دوباره کنترل می‌شود؛ موجودی رزرو و کد تخفیف مصرف می‌شود (بخش ۱۲ و ۲۳ سند)
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "برای ثبت سفارش ابتدا وارد حساب شوید", 401);
  const body = await readJson<Body>(req);

  const addr = body?.address;
  if (!addr?.city?.trim() || !addr?.line?.trim() || !addr?.receiverName?.trim() || !/^09\d{9}$/.test((addr.receiverPhone ?? "").trim())) {
    return err("BAD_ADDRESS", "اطلاعات نشانی تحویل ناقص است");
  }

  const method = body?.method === "INSTALLMENT" ? "INSTALLMENT" : "CASH";
  const { cart } = await getOrCreateCart(req);
  const payload = await cartPayload(cart.id);
  if (payload.items.length === 0) return err("EMPTY_CART", "سبد خرید خالی است", 409);

  const items = payload.items.map((i) => ({ productId: i.productId, qty: i.qty }));
  const quote = await buildQuote(items, { couponCode: body?.couponCode, shippingMethod: body?.shippingMethod, userId: user.id });
  if (quote.items.length === 0) return err("BAD_CART", "اقلام سبد معتبر نیستند", 409);
  if (quote.issues.length > 0) {
    return err("QUOTE_ISSUES", "مغایرت در سبد؛ لطفاً اصلاح کنید", 409, quote.issues);
  }

  // مسیر اقساطی: اعتبارسنجی طرح (بخش ۱۳-۲ سند)
  let plan = null;
  let installmentQuote = null;
  if (method === "INSTALLMENT") {
    if (!body?.planId) return err("PLAN_REQUIRED", "انتخاب طرح اقساط الزامی است");
    plan = await db.installmentPlan.findUnique({ where: { id: body.planId }, include: { provider: true } });
    if (!plan || !plan.active || !plan.provider.active) {
      return err("PLAN_INACTIVE", "طرح اقساط انتخابی فعال نیست", 409);
    }
    if (!planAllowsAmount(plan, quote.total)) {
      return err("PLAN_AMOUNT", "مبلغ سفارش در بازه مجاز این طرح نیست", 409);
    }
    const opts = JSON.parse(plan.monthsOptions || "[]") as number[];
    const months = Math.floor(Number(body?.months ?? opts[0] ?? 12));
    if (!opts.includes(months)) return err("PLAN_MONTHS", "تعداد اقساط مجاز نیست", 409);
    installmentQuote = calcInstallment(quote.total, {
      months,
      downPaymentPercent: body?.downPaymentPercent ?? plan.downPaymentPercent,
      feePercent: plan.feePercent,
      serviceFee: plan.serviceFee,
    });
  }

  // کنترل نهایی موجودی پیش از ثبت (قیمت و موجودی دوباره بررسی شده است)
  const blocked = quote.issues.some((i) => i.includes("موجودی"));
  if (blocked) return err("OUT_OF_STOCK", "موجودی کافی برای ثبت سفارش وجود ندارد", 409);

  const count = await db.order.count();
  const addressSnapshot = JSON.stringify({
    title: addr.title ?? "نشانی تحویل",
    province: addr.province ?? addr.city,
    city: addr.city,
    line: addr.line,
    postalCode: addr.postalCode,
    receiverName: addr.receiverName,
    receiverPhone: addr.receiverPhone,
  });

  // مصرف کیف پول (دیجی‌پی) — فقط سفارش نقدی؛ کسری با درگاه پرداخت می‌شود
  let walletUsed = 0n;
  if (method === "CASH" && body?.useWallet) {
    const balance = await walletBalance(user.id);
    walletUsed = balance > quote.total ? quote.total : balance;
  }
  const gatewayDue = quote.total - walletUsed;

  const order = await db.order.create({
    data: {
      code: nextOrderCode(count),
      userId: user.id,
      status: method === "CASH" ? ORDER_STATUS.AWAITING_PAYMENT : ORDER_STATUS.AWAITING_CREDIT,
      method,
      subtotal: quote.subtotal,
      discount: quote.discount,
      shipping: quote.shipping,
      total: quote.total,
      walletUsed,
      couponCode: quote.couponCode,
      addressSnapshot,
      city: addr.city.trim(),
      shippingMethod: quote.shippingMethod,
      planId: plan?.id,
      providerCode: plan?.provider.code,
      note: body?.note,
    },
  });

  for (const it of quote.items) {
    await db.orderItem.create({
      data: {
        orderId: order.id, productId: it.productId, sku: it.sku, nameFa: it.nameFa,
        unitPrice: it.unitPrice, qty: it.qty, lineTotal: it.lineTotal,
        warrantyMonths: null,
      },
    });
  }
  // ضمانت از محصول
  const prods = await db.product.findMany({ where: { id: { in: quote.items.map((i) => i.productId) } }, select: { id: true, warrantyMonths: true, supplierId: true } });
  for (const p of prods) {
    await db.orderItem.updateMany({
      where: { orderId: order.id, productId: p.id },
      data: { warrantyMonths: p.warrantyMonths, supplierId: p.supplierId },
    });
  }

  await db.orderStatusHistory.create({ data: { orderId: order.id, from: null, to: "DRAFT", note: "ایجاد سفارش", userId: user.id } });
  await db.orderStatusHistory.create({
    data: {
      orderId: order.id, from: "DRAFT",
      to: method === "CASH" ? ORDER_STATUS.AWAITING_PAYMENT : ORDER_STATUS.AWAITING_CREDIT,
      note: method === "CASH" ? "در انتظار پرداخت" : "درخواست اعتبار ثبت شد",
      userId: user.id,
    },
  });

  await reserveStock(items, order.id, "ORDER");

  if (quote.couponCode && quote.discount > 0n) {
    await db.coupon.updateMany({ where: { code: quote.couponCode }, data: { usedCount: { increment: 1 } } });
  }

  // خروج اقلام از سبد
  await db.cartItem.deleteMany({ where: { cartId: cart.id } });
  await db.cart.update({ where: { id: cart.id }, data: { status: "CONVERTED" } });

  let paymentUrl: string | null = null;
  let paymentError: string | null = null;
  if (method === "CASH") {
    if (gatewayDue <= 0n) {
      // پرداخت کامل با کیف پول — بدون نیاز به درگاه
      await addWalletTx({ userId: user.id, amount: -walletUsed, type: "SPEND", refType: "ORDER", refId: order.id, note: `پرداخت کامل سفارش ${order.code} از کیف پول` });
      await db.orderStatusHistory.create({
        data: { orderId: order.id, from: ORDER_STATUS.AWAITING_PAYMENT, to: ORDER_STATUS.CONFIRMED, note: "پرداخت کامل با کیف پول انجام شد", userId: user.id },
      });
      await db.order.update({ where: { id: order.id }, data: { status: ORDER_STATUS.CONFIRMED } });
      await awardLoyaltyForOrder(order.id, user.id, quote.total);
      await notifyUser(user.id, "ORDER", `سفارش ${order.code} تأیید شد`, "پرداخت با کیف پول کامل شد و سفارش برای آماده‌سازی ارجاع شد.", `/orders/${order.id}`);
    } else {
      if (walletUsed > 0n) {
        await addWalletTx({ userId: user.id, amount: -walletUsed, type: "SPEND", refType: "ORDER", refId: order.id, note: `پرداخت بخشی از سفارش ${order.code} از کیف پول` });
        await notifyUser(user.id, "WALLET", "مصرف کیف پول", `${walletUsed} ریال از موجودی کیف پول برای سفارش ${order.code} استفاده شد.`, `/orders/${order.id}`);
      }
      const intentToken = newIntentToken();
      const payment = await db.payment.create({
        data: {
          orderId: order.id, provider: "ZARINPAL", method: "CASH", amount: gatewayDue,
          status: "CREATED", intentToken,
        },
      });
      try {
        // ایجاد تراکنش در درگاه از طریق آداپتور (SIMULATION → درگاه داخلی | LIVE → StartPay زرین‌پال)
        const origin = await resolveOrigin(req);
        const started = await startGatewayPayment({
          paymentId: payment.id,
          intentToken,
          amount: gatewayDue,
          orderCode: order.code,
          origin,
          description: `پرداخت سفارش ${order.code} — فروشگاه LEVINO`,
          mobile: user.phone,
        });
        paymentUrl = started.redirectUrl;
      } catch (e) {
        paymentError = (e as Error).message;
        await db.orderStatusHistory.create({
          data: { orderId: order.id, from: ORDER_STATUS.AWAITING_PAYMENT, to: ORDER_STATUS.AWAITING_PAYMENT, note: `خطا در ایجاد تراکنش درگاه: ${paymentError}` },
        });
      }
    }
  } else if (plan && installmentQuote) {
    const app = await db.creditApplication.create({
      data: {
        orderId: order.id, providerId: plan.providerId, planId: plan.id, userId: user.id,
        phone: user.phone,
        months: installmentQuote.months,
        downPaymentPercent: body?.downPaymentPercent ?? plan.downPaymentPercent,
        financedAmount: installmentQuote.financed,
        monthlyInstallment: installmentQuote.monthly,
        totalPayable: installmentQuote.totalPayable,
        status: "SUBMITTED",
        externalRef: `${plan.provider.code.toUpperCase()}-${order.code}`,
      },
    });
    // ارسال درخواست به اعتباردهنده از طریق آداپتور (SIMULATION | LIVE) — ROADMAP فاز ۴
    let partnerNote = "درخواست اعتبار به شریک ارسال شد";
    try {
      const sent = await submitToPartner(plan.provider, app);
      partnerNote = sent.message;
      await db.creditApplication.update({
        where: { id: app.id },
        data: { externalRef: sent.externalRef, statusNote: sent.message },
      });
    } catch (e) {
      partnerNote = `خطا در ارسال به شریک: ${(e as Error).message}`;
      await db.creditApplication.update({
        where: { id: app.id },
        data: { statusNote: partnerNote, status: "ACTION_REQUIRED" },
      });
    }
    await db.orderStatusHistory.create({
      data: { orderId: order.id, from: ORDER_STATUS.AWAITING_CREDIT, to: ORDER_STATUS.AWAITING_CREDIT, note: partnerNote, userId: user.id },
    });
  }

  await logAudit({ action: "ORDER_CREATE", entity: "order", entityId: order.id, after: { code: order.code, total: order.total.toString(), method }, userId: user.id, ip: clientIp(req) });

  return ok({
    orderId: order.id,
    code: order.code,
    status: order.status,
    method,
    total: order.total,
    walletUsed: order.walletUsed,
    paymentUrl,
    paymentError,
    creditApplication: method === "INSTALLMENT" ? { status: "SUBMITTED", provider: plan?.provider.name } : null,
  });
}

/** GET /api/v1/orders — سفارش‌های کاربر جاری */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return err("UNAUTHORIZED", "ابتدا وارد حساب شوید", 401);
  const orders = await db.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { items: true, creditApplication: { include: { provider: true } } },
  });
  return ok({ orders });
}
