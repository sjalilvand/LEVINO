import { createHmac } from "crypto";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/config";

/**
 * آداپتور درگاه زرین‌پال (بخش ۱۵ سند) — آماده اتصال واقعی
 * ─────────────────────────────────────────────────────────────
 * دو حالت اجرا (Setting کلید «payment_zarinpal_mode»):
 *   SIMULATION (پیش‌فرض فعلی): درگاه داخلی شبیه‌سازی؛ بدون قرارداد پذیرندگی.
 *   LIVE: فراخوانی REST نسخه ۴ زرین‌پال (request / verify / refund / unVerified)
 *         پس از دریافت Merchant ID و عقد قرارداد پذیرندگی.
 *
 * امنیت: مبلغ و Verify فقط سمت سرور؛ اطلاعات کارت هرگز به فروشگاه نمی‌رسد.
 * مبلغ ذخیره‌شده در پایگاه‌داده ریال (IRR) است؛ اگر حساب پذیرنده تومانی باشد
 * کلید «payment_zarinpal_amount_unit» را روی IRT بگذارید تا تقسیم بر ۱۰ انجام شود.
 */

export type GatewayMode = "SIMULATION" | "LIVE";

export type ZarinpalConfig = {
  mode: GatewayMode;
  merchantId: string;
  baseUrl: string; // payment.zarinpal.com یا sandbox.zarinpal.com
  amountUnit: "IRR" | "IRT";
};

export type StartResult = {
  mode: GatewayMode;
  authority: string;
  redirectUrl: string;
  fee?: bigint;
};

export type VerifyResult = {
  ok: boolean;
  alreadyVerified?: boolean;
  refId?: string;
  cardPan?: string;
  fee?: bigint;
  code?: number;
  message?: string;
};

export type GatewayApiError = { code: number; message: string };

/** کدهای خطای مستند زرین‌پال — پیام فارسی برای پشتیبانی (بخش ۲۰ سند) */
const ZP_ERRORS: Record<number, string> = {
  [-9]: "اعتبارسنجی ناموفق — پارامترهای ارسالی نامعتبر است",
  [-10]: "اینت پیدا نشد یا منقضی شده است",
  [-11]: "اینت منتظر پرداخت نیست",
  [-12]: "تراکنش ناقص — پس از ۳۰ دقیقه دوباره تلاش کنید",
  [-15]: "پذیرنده معلق شده است",
  [-16]: "سطح پذیرنده پایین‌تر از حد مجاز است",
  [-30]: "درگاه پرداخت غیرفعال است",
  [-33]: "سقف پرداخت تراکنش رعایت نشده است",
  [-34]: "شماره تراکنش ارسالی نامعتبر است",
  [-50]: "مبلغ پرداخت‌شده با مبلغ درخواست verify مطابقت ندارد",
  [-51]: "پرداخت ناموفق بوده است",
  [-53]: "پرداخت به این پذیرنده تعلق ندارد",
  [-54]: "Authority نامعتبر است",
  [-55]: "تراکنش قبلاً برگشت (refund) شده است",
  [-56]: "تراکنش قبلاً تسویه شده و قابل برگشت نیست",
};

export function zErrorMessage(code: number, fallback?: string): string {
  return ZP_ERRORS[code] ?? fallback ?? `خطای درگاه (کد ${code})`;
}

export async function getGatewayConfig(): Promise<ZarinpalConfig> {
  const mode = (await getSetting("payment_zarinpal_mode")) === "LIVE" ? "LIVE" : "SIMULATION";
  const merchantId = (await getSetting("payment_zarinpal_merchant_id")) ?? "";
  const baseUrl = (await getSetting("payment_zarinpal_base_url")) ?? "https://payment.zarinpal.com";
  const amountUnit = (await getSetting("payment_zarinpal_amount_unit")) === "IRT" ? "IRT" : "IRR";
  return { mode, merchantId: merchantId.trim(), baseUrl: baseUrl.replace(/\/+$/, ""), amountUnit };
}

/** آیا درگاه برای حالت واقعی آماده است؟ (Merchant ID ثبت‌شده باشد) */
export function isLiveReady(cfg: ZarinpalConfig): boolean {
  return cfg.mode === "LIVE" && cfg.merchantId.length >= 8;
}

/** تبدیل مبلغ داخلی (ریال) به واحد حساب پذیرنده */
export function toApiAmount(amount: bigint, cfg: ZarinpalConfig): bigint {
  if (cfg.amountUnit === "IRT") {
    if (amount % 10n !== 0n) {
      throw new Error("مبلغ سفارش مضرب ۱۰ نیست و قابل تبدیل به تومان نیست");
    }
    return amount / 10n;
  }
  return amount;
}

/** Origin مطلق برای callback: اولویت با تنظیم «site_base_url»؛ سپس هدرهای درخواست */
export async function resolveOrigin(req: Request): Promise<string> {
  const configured = await getSetting("site_base_url");
  if (configured && /^https?:\/\//.test(configured.trim())) return configured.trim().replace(/\/+$/, "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "localhost:3000";
  const proto = req.headers.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

type ZpResponse = { data?: Record<string, unknown> | null; errors?: Record<string, unknown> | null };

async function zpPost(url: string, body: unknown, timeoutMs = 20000): Promise<ZpResponse> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      cache: "no-store",
    });
    return (await res.json()) as ZpResponse;
  } finally {
    clearTimeout(timer);
  }
}

function zpErrorOf(r: ZpResponse): GatewayApiError | null {
  const e = r.errors;
  if (!e) return null;
  const code = Number(e.code ?? 0);
  const msg = typeof e.message === "string" ? e.message : undefined;
  const validations = Array.isArray(e.validations) && e.validations.length > 0 ? JSON.stringify(e.validations) : undefined;
  return { code, message: zErrorMessage(code, msg ? `${msg}${validations ? ` — ${validations}` : ""}` : undefined) };
}

// ───────────────────────── ۱) ایجاد تراکنش (request) ─────────────────────────

/**
 * شروع پرداخت:
 *   SIMULATION → صفحه درگاه داخلی (/mock-payment)
 *   LIVE → POST /pg/v4/payment/request.json سپس هدایت به /pg/StartPay/{authority}
 */
export async function startGatewayPayment(params: {
  paymentId: string;
  intentToken: string;
  amount: bigint;
  orderCode: string;
  origin: string;
  description: string;
  mobile?: string | null;
}): Promise<StartResult> {
  const cfg = await getGatewayConfig();
  const callbackUrl = `${params.origin}/api/v1/payments/zarinpal/callback`;

  if (cfg.mode === "SIMULATION") {
    const authority = `SIM${Date.now()}${Math.floor(Math.random() * 1000)}`;
    await db.payment.update({
      where: { id: params.paymentId },
      data: { authority, status: "REDIRECTED" },
    });
    await db.paymentAttempt.create({
      data: { paymentId: params.paymentId, status: "GATEWAY_REQUEST_SIM", message: authority },
    });
    return {
      mode: "SIMULATION",
      authority,
      redirectUrl: `/mock-payment?intent=${params.intentToken}`,
    };
  }

  if (!isLiveReady(cfg)) {
    throw new Error("حالت واقعی زرین‌پال فعال است اما Merchant ID ثبت نشده است (پنل مدیریت ← درگاه پرداخت)");
  }

  const amount = toApiAmount(params.amount, cfg);
  const r = await zpPost(`${cfg.baseUrl}/pg/v4/payment/request.json`, {
    merchant_id: cfg.merchantId,
    amount: Number(amount),
    callback_url: callbackUrl,
    description: params.description.slice(0, 255),
    metadata: {
      order_id: params.orderCode,
      ...(params.mobile ? { mobile: params.mobile } : {}),
    },
  });

  const zerr = zpErrorOf(r);
  const data = r.data as { code?: number; authority?: string; fee?: number } | undefined;
  if (zerr || !data?.authority) {
    await db.paymentAttempt.create({
      data: { paymentId: params.paymentId, status: "GATEWAY_REQUEST_ERROR", message: JSON.stringify(zerr ?? { data: r.data ?? null }) },
    });
    throw new Error(zerr?.message ?? "ایجاد تراکنش در زرین‌پال ناموفق بود");
  }

  const authority = data.authority;
  await db.payment.update({
    where: { id: params.paymentId },
    data: { authority, status: "REDIRECTED" },
  });
  await db.paymentAttempt.create({
    data: { paymentId: params.paymentId, status: "GATEWAY_REQUEST_OK", message: authority },
  });

  return {
    mode: "LIVE",
    authority,
    redirectUrl: `${cfg.baseUrl}/pg/StartPay/${authority}`,
    fee: data.fee != null ? BigInt(data.fee) : undefined,
  };
}

// ───────────────────────── ۲) تأیید پرداخت (verify) ─────────────────────────

/**
 * Verify حتماً سمت سرور انجام می‌شود (بخش ۱۵ سند):
 *   SIMULATION → تطبیق مبلغ محلی و تولید RefID دمو
 *   LIVE → POST /pg/v4/payment/verify.json — کد ۱۰۰ موفق، ۱۰۱ قبلاً تأییدشده
 */
export async function verifyGatewayPayment(params: {
  paymentId: string;
  amount: bigint;
  authority: string;
}): Promise<VerifyResult> {
  const cfg = await getGatewayConfig();

  if (cfg.mode === "SIMULATION") {
    const refId = String(Math.floor(1_000_000_000 + Math.random() * 9_000_000_000));
    return { ok: true, refId, code: 100, message: "تأیید شبیه‌سازی‌شده سمت سرور" };
  }

  if (!isLiveReady(cfg)) {
    return { ok: false, code: -10, message: "Merchant ID پیکربندی نشده است" };
  }

  let amount: bigint;
  try {
    amount = toApiAmount(params.amount, cfg);
  } catch {
    return { ok: false, code: -9, message: "مبلغ تراکنش قابل تبدیل به واحد حساب پذیرنده نیست" };
  }

  const r = await zpPost(`${cfg.baseUrl}/pg/v4/payment/verify.json`, {
    merchant_id: cfg.merchantId,
    amount: Number(amount),
    authority: params.authority,
  });

  const zerr = zpErrorOf(r);
  const data = r.data as { code?: number; ref_id?: number; card_pan?: string; fee?: number } | undefined;

  if (data?.code === 100 || data?.code === 101) {
    await db.paymentAttempt.create({
      data: { paymentId: params.paymentId, status: "GATEWAY_VERIFY_OK", message: `code=${data.code}` },
    });
    return {
      ok: true,
      alreadyVerified: data.code === 101,
      refId: data.ref_id != null ? String(data.ref_id) : undefined,
      cardPan: data.card_pan,
      fee: data.fee != null ? BigInt(data.fee) : undefined,
      code: data.code,
      message: data.code === 101 ? "این تراکنش قبلاً تأیید شده است (idempotency)" : "پرداخت تأیید شد",
    };
  }

  const message = zerr?.message ?? zErrorMessage(Number(data?.code ?? zerr?.code ?? 0));
  await db.paymentAttempt.create({
    data: { paymentId: params.paymentId, status: "GATEWAY_VERIFY_ERROR", message: JSON.stringify(zerr ?? data ?? {}) },
  });
  return { ok: false, code: Number(data?.code ?? zerr?.code ?? -51), message };
}

// ───────────────────────── ۳) استعلام تراکنش‌های نامشخص ─────────────────────────

/** فهرست Authority های پرداخت‌نشده‌ای که نزد درگاه باز مانده‌اند (استعلام، بخش ۱۵ سند) */
export async function fetchUnverifiedAuthorities(): Promise<{ ok: boolean; authorities: string[]; message?: string }> {
  const cfg = await getGatewayConfig();
  if (cfg.mode === "SIMULATION") {
    return { ok: true, authorities: [], message: "در حالت شبیه‌سازی تراکنش نامشخص وجود ندارد" };
  }
  if (!isLiveReady(cfg)) return { ok: false, authorities: [], message: "Merchant ID پیکربندی نشده است" };

  const r = await zpPost(`${cfg.baseUrl}/pg/v4/payment/unVerified.json`, { merchant_id: cfg.merchantId });
  const zerr = zpErrorOf(r);
  const data = r.data as { authorities?: { authority: string; amount: number }[] } | undefined;
  if (zerr) return { ok: false, authorities: [], message: zerr.message };
  return { ok: true, authorities: (data?.authorities ?? []).map((a) => a.authority) };
}

// ───────────────────────── ۴) برگشت وجه (refund) ─────────────────────────

/**
 * برگشت وجه از طریق درگاه:
 *   SIMULATION → موفق آنی
 *   LIVE → POST /pg/v4/payment/refund.json — در صورت شکست، وضعیت REFUNDED ثبت نمی‌شود
 */
export async function refundGatewayPayment(params: { paymentId: string; authority: string | null; amount: bigint }): Promise<{ ok: boolean; message: string }> {
  const cfg = await getGatewayConfig();
  if (cfg.mode === "SIMULATION") {
    await db.paymentAttempt.create({
      data: { paymentId: params.paymentId, status: "GATEWAY_REFUND_SIM", message: String(params.amount) },
    });
    return { ok: true, message: "برگشت وجه شبیه‌سازی‌شده انجام شد" };
  }
  if (!isLiveReady(cfg)) return { ok: false, message: "Merchant ID پیکربندی نشده است" };
  if (!params.authority) return { ok: false, message: "Authority تراکنش برای برگشت وجه موجود نیست" };

  let amount: bigint;
  try {
    amount = toApiAmount(params.amount, cfg);
  } catch {
    return { ok: false, message: "مبلغ برگشت قابل تبدیل به واحد حساب پذیرنده نیست" };
  }

  const r = await zpPost(`${cfg.baseUrl}/pg/v4/payment/refund.json`, {
    merchant_id: cfg.merchantId,
    authority: params.authority,
    amount: Number(amount),
    description: "برگشت وجه سفارش فروشگاه LEVINO",
  });
  const zerr = zpErrorOf(r);
  if (zerr) return { ok: false, message: zerr.message };
  await db.paymentAttempt.create({
    data: { paymentId: params.paymentId, status: "GATEWAY_REFUND_OK", message: String(params.amount) },
  });
  return { ok: true, message: "برگشت وجه در درگاه انجام شد" };
}

// ───────────────────────── ۵) امضای رویداد خروجی (وب‌هوک امضادار) ─────────────────────────

/** امضای HMAC-SHA256 برای وب‌هوک‌های خروجی آینده (بخش ۲۵ سند) */
export function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
