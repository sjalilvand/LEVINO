import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { ORDER_STATUS } from "@/lib/status";
import { releaseStock } from "@/lib/stock";

/**
 * آداپتور اعتباردهنده (بخش ۱۳ و ۲۳-۳ سند) — آماده اتصال اولین شریک پس از عقد قرارداد
 * ─────────────────────────────────────────────────────────────────────────────
 * هر شریک در جدول CreditProvider با کد یکتا ثبت می‌شود و پیکربندی آن در ستون
 * settings (JSON) نگهداری می‌شود:
 *   {
 *     "mode": "SIMULATION" | "LIVE",
 *     "baseUrl": "https://partner-api.example.ir",
 *     "apiKey": "...",            // در هدر Authorization: Bearer
 *     "webhookSecret": "...",     // امضای HMAC-SHA256 وب‌هوک ورودی
 *     "paths": { "health": "/health", "application": "/applications",
 *                "confirm": "/applications/{ref}/confirm", "cancel": "/applications/{ref}/cancel",
 *                "reconcile": "/reconcile" }
 *   }
 * حالت پیش‌فرض SIMULATION است؛ پس از عقد قرارداد فقط پیکربندی کامل و تغییر mode کافی است.
 */

export type PartnerMode = "SIMULATION" | "LIVE";

export type PartnerConfig = {
  mode: PartnerMode;
  baseUrl: string;
  apiKey: string;
  webhookSecret: string;
  paths: { health: string; application: string; confirm: string; cancel: string; reconcile: string };
};

export type PartnerResult = { ok: boolean; externalRef?: string; message: string; mode: PartnerMode };

const DEFAULT_PATHS = {
  health: "/health",
  application: "/applications",
  confirm: "/applications/{ref}/confirm",
  cancel: "/applications/{ref}/cancel",
  reconcile: "/reconcile",
};

type ProviderLike = { id: string; code: string; name: string; webhookSecret: string | null; settings: string | null };

export function parsePartnerConfig(provider: ProviderLike): PartnerConfig {
  let raw: Record<string, unknown> = {};
  try {
    raw = provider.settings ? (JSON.parse(provider.settings) as Record<string, unknown>) : {};
  } catch {
    raw = {};
  }
  const paths = { ...DEFAULT_PATHS } as Record<string, string>;
  const custom = (raw.paths ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(DEFAULT_PATHS)) {
    if (typeof custom[k] === "string" && custom[k]) paths[k] = custom[k] as string;
  }
  return {
    mode: raw.mode === "LIVE" ? "LIVE" : "SIMULATION",
    baseUrl: typeof raw.baseUrl === "string" ? raw.baseUrl.replace(/\/+$/, "") : "",
    apiKey: typeof raw.apiKey === "string" ? raw.apiKey : "",
    webhookSecret: provider.webhookSecret ?? (typeof raw.webhookSecret === "string" ? raw.webhookSecret : ""),
    paths: paths as PartnerConfig["paths"],
  };
}

/** تولید و ذخیره رمز وب‌هوک در صورت نبود — برای امضای HMAC لازم است */
export async function ensureWebhookSecret(provider: ProviderLike): Promise<string> {
  if (provider.webhookSecret && provider.webhookSecret.length >= 16) return provider.webhookSecret;
  const secret = `whsec_${randomBytes(24).toString("hex")}`;
  await db.creditProvider.update({ where: { id: provider.id }, data: { webhookSecret: secret } });
  return secret;
}

export function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/** تطبیق امن امضای وب‌هوک (timing-safe) — هدر x-levino-signature */
export function verifyWebhookSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = signPayload(rawBody, secret);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim().toLowerCase(), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function partnerPost(cfg: PartnerConfig, path: string, body: unknown, timeoutMs = 20000): Promise<Record<string, unknown>> {
  if (!cfg.baseUrl) throw new Error("پایه API شریک پیکربندی نشده است (baseUrl در تنظیمات اعتباردهنده)");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${cfg.baseUrl}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const msg = typeof json.message === "string" ? json.message : `HTTP ${res.status}`;
      throw new Error(`خطای API شریک: ${msg}`);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

function fillRef(path: string, externalRef: string): string {
  return path.replace("{ref}", encodeURIComponent(externalRef));
}

// ───────────────────────── ارسال درخواست اعتبار (Create Application) ─────────────────────────

/** ارسال/به‌روزرسانی درخواست اعتبار نزد شریک */
export async function submitToPartner(
  provider: ProviderLike,
  app: { id: string; phone: string; nationalId: string | null; months: number; financedAmount: bigint; monthlyInstallment: bigint; totalPayable: bigint; downPaymentPercent: number; externalRef: string | null },
  order?: { code: string; total: bigint }
): Promise<PartnerResult> {
  const cfg = parsePartnerConfig(provider);
  const externalRef = app.externalRef ?? `${provider.code.toUpperCase()}-${app.id.slice(-8).toUpperCase()}`;

  if (cfg.mode === "SIMULATION") {
    return {
      ok: true,
      mode: "SIMULATION",
      externalRef,
      message: "درخواست اعتبار نزد شریک ثبت شد (شبیه‌سازی — منتظر بررسی و تصمیم)",
    };
  }

  try {
    const r = await partnerPost(cfg, cfg.paths.application, {
      external_ref: externalRef,
      phone: app.phone,
      national_id: app.nationalId,
      months: app.months,
      down_payment_percent: app.downPaymentPercent,
      financed_amount: Number(app.financedAmount),
      monthly_installment: Number(app.monthlyInstallment),
      total_payable: Number(app.totalPayable),
      ...(order ? { order_code: order.code, order_total: Number(order.total) } : {}),
    });
    const ref = typeof r.external_ref === "string" ? r.external_ref : typeof r.reference === "string" ? r.reference : externalRef;
    return { ok: true, mode: "LIVE", externalRef: ref, message: `درخواست اعتبار نزد شریک ارسال شد (${ref})` };
  } catch (e) {
    throw new Error(`ارسال درخواست اعتبار به شریک ناموفق بود: ${(e as Error).message}`);
  }
}

// ───────────────────────── تأیید خرید نزد شریک (Confirm) ─────────────────────────

export async function confirmPurchaseAtPartner(
  provider: ProviderLike,
  app: { externalRef: string | null; financedAmount: bigint; monthlyInstallment: bigint; months: number }
): Promise<PartnerResult> {
  const cfg = parsePartnerConfig(provider);
  const ref = app.externalRef ?? "-";
  if (cfg.mode === "SIMULATION") {
    return { ok: true, mode: "SIMULATION", externalRef: ref, message: "خرید نزد شریک تأیید شد (شبیه‌سازی)" };
  }
  try {
    const r = await partnerPost(cfg, fillRef(cfg.paths.confirm, ref), {
      external_ref: ref,
      financed_amount: Number(app.financedAmount),
      monthly_installment: Number(app.monthlyInstallment),
      months: app.months,
    });
    const msg = typeof r.message === "string" ? r.message : "خرید نزد شریک تأیید شد";
    return { ok: true, mode: "LIVE", externalRef: ref, message: msg };
  } catch (e) {
    throw new Error(`تأیید خرید نزد شریک ناموفق بود: ${(e as Error).message}`);
  }
}

// ───────────────────────── لغو درخواست نزد شریک (Cancel) ─────────────────────────

export async function cancelAtPartner(provider: ProviderLike, app: { externalRef: string | null }, note?: string): Promise<PartnerResult> {
  const cfg = parsePartnerConfig(provider);
  const ref = app.externalRef ?? "-";
  if (cfg.mode === "SIMULATION") {
    return { ok: true, mode: "SIMULATION", externalRef: ref, message: `درخواست نزد شریک لغو شد (شبیه‌سازی)${note ? ` — ${note}` : ""}` };
  }
  try {
    const r = await partnerPost(cfg, fillRef(cfg.paths.cancel, ref), { external_ref: ref, reason: note ?? "cancel" });
    const msg = typeof r.message === "string" ? r.message : "درخواست نزد شریک لغو شد";
    return { ok: true, mode: "LIVE", externalRef: ref, message: msg };
  } catch (e) {
    throw new Error(`لغو نزد شریک ناموفق بود: ${(e as Error).message}`);
  }
}

// ───────────────────────── Health Check ─────────────────────────

export async function partnerHealthCheck(provider: ProviderLike): Promise<{ ok: boolean; mode: PartnerMode; latencyMs: number; endpoint: string; message: string }> {
  const cfg = parsePartnerConfig(provider);
  const endpoint = cfg.mode === "LIVE" ? `${cfg.baseUrl}${cfg.paths.health}` : "internal://simulation";
  const t0 = Date.now();
  if (cfg.mode === "SIMULATION") {
    return { ok: true, mode: "SIMULATION", latencyMs: Date.now() - t0, endpoint, message: "حالت شبیه‌سازی فعال است — اتصال واقعی پس از قرارداد" };
  }
  try {
    if (!cfg.baseUrl) throw new Error("baseUrl پیکربندی نشده است");
    const res = await fetch(`${cfg.baseUrl}${cfg.paths.health}`, {
      headers: cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {},
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    const latencyMs = Date.now() - t0;
    return { ok: res.ok, mode: "LIVE", latencyMs, endpoint, message: res.ok ? "اتصال برقرار است" : `پاسخ HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, mode: "LIVE", latencyMs: Date.now() - t0, endpoint, message: (e as Error).message };
  }
}

// ───────────────────────── Reconciliation (تسویه و مغایرت) ─────────────────────────

export async function reconcileWithPartner(provider: ProviderLike): Promise<{ ok: boolean; mode: PartnerMode; findings: Record<string, unknown>; message: string }> {
  const cfg = parsePartnerConfig(provider);
  const apps = await db.creditApplication.findMany({
    where: { providerId: provider.id, status: "PURCHASE_CONFIRMED" },
    include: { schedule: true },
  });
  const totalSchedule = apps.reduce((s, a) => s + a.schedule.length, 0);
  const paidSchedule = apps.reduce((s, a) => s + a.schedule.filter((i) => i.status === "PAID").length, 0);

  if (cfg.mode === "SIMULATION") {
    const findings = {
      provider: provider.code,
      mode: "SIMULATION",
      applicationsChecked: apps.length,
      installmentRows: totalSchedule,
      paidRows: paidSchedule,
      pendingRows: totalSchedule - paidSchedule,
      note: "در حالت شبیه‌سازی، مغایرت فقط بین جدول اقساط داخلی و تسویه‌های ثبت‌شده سنجیده می‌شود",
    };
    return { ok: true, mode: "SIMULATION", findings, message: `تطبیق انجام شد: ${paidSchedule} قسط پرداخت‌شده از ${totalSchedule} قسط` };
  }

  try {
    const r = await partnerPost(cfg, cfg.paths.reconcile, { external_refs: apps.map((a) => a.externalRef).filter(Boolean) });
    return { ok: true, mode: "LIVE", findings: { provider: provider.code, partner: r, internalPaid: paidSchedule, internalTotal: totalSchedule }, message: "تطبیق با پاسخ شریک انجام شد" };
  } catch (e) {
    return { ok: false, mode: "LIVE", findings: { provider: provider.code, error: (e as Error).message }, message: `تطبیق ناموفق: ${(e as Error).message}` };
  }
}

// ───────────────────────── جریان مشترک تصمیم (مدیر یا وب‌هوک شریک) ─────────────────────────

/** تأیید خرید: جدول اقساط + پرداخت تسویه‌معوق + سفارش CONFIRMED (بخش ۲۳-۳ سند) */
export async function applyPurchaseConfirmation(
  app: { id: string; orderId: string; months: number; monthlyInstallment: bigint; totalPayable: bigint; financedAmount: bigint; orderTotal: bigint; orderStatus: string; providerCode: string; planId: string | null },
  externalRef: string,
  actorId?: string
): Promise<{ scheduleCount: number }> {
  const payable = app.orderTotal - (app.orderTotal - app.financedAmount); // منهای پیش‌پرداخت
  const monthly = app.monthlyInstallment;
  const lastAmount = payable - monthly * BigInt(app.months - 1);
  const scheduleRows = Array.from({ length: app.months }, (_, idx) => ({
    applicationId: app.id,
    orderId: app.orderId,
    monthNo: idx + 1,
    amount: idx === app.months - 1 ? lastAmount : monthly,
    dueDate: new Date(Date.now() + (idx + 1) * 30 * 86400000),
    status: "PENDING",
  }));
  await db.installmentSchedule.createMany({ data: scheduleRows });

  await db.payment.create({
    data: {
      orderId: app.orderId, provider: app.providerCode, method: "INSTALLMENT",
      amount: app.orderTotal, status: "SETTLEMENT_PENDING", intentToken: `credit-${randomBytes(16).toString("hex")}`,
    },
  });
  await db.settlement.create({
    data: {
      providerRef: app.providerCode, orderId: app.orderId, type: "CREDIT",
      expectedAmount: payable,
      dueDate: new Date(Date.now() + 30 * 86400000),
      status: "PENDING", note: "تسویه مبلغ مشمول اعتبار توسط شریک",
    },
  });

  await db.orderStatusHistory.create({
    data: { orderId: app.orderId, from: app.orderStatus, to: ORDER_STATUS.CONFIRMED, note: `اعتبار تأیید شد (${app.providerCode})`, userId: actorId },
  });
  await db.order.update({ where: { id: app.orderId }, data: { status: ORDER_STATUS.CONFIRMED } });
  return { scheduleCount: scheduleRows.length };
}

/** رد درخواست اعتبار: لغو سفارش + آزادسازی موجودی */
export async function applyRejection(
  app: { id: string; orderId: string; orderStatus: string; items: { productId: string; qty: number }[] },
  note: string | undefined,
  actorId?: string
): Promise<void> {
  const order = app;
  if (!["DELIVERED", "COMPLETED"].includes(order.orderStatus)) {
    await db.orderStatusHistory.create({
      data: { orderId: order.orderId, from: order.orderStatus, to: ORDER_STATUS.CANCELLED, note: `درخواست اعتبار رد شد${note ? ` — ${note}` : ""}`, userId: actorId },
    });
    await db.order.update({ where: { id: order.orderId }, data: { status: ORDER_STATUS.CANCELLED } });
    await releaseStock(order.items.map((i) => ({ productId: i.productId, qty: i.qty })), order.orderId);
  }
}
