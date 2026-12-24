"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

// ─── آیکون SVG ──────────────────────────────────────────────
export function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}

// ─── ابزارها ────────────────────────────────────────────────

export function formatToman(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  return new Intl.NumberFormat("fa-IR").format(Math.round(v / 10)) + " تومان";
}

export function faNum(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  return new Intl.NumberFormat("fa-IR").format(v);
}

export function faDate(d: string | null | undefined): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric" }).format(new Date(d));
}

export function faDateTime(d: string | null | undefined): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(new Date(d));
}

/** فراخوانی API با ساختار استاندارد پاسخ */
export async function api<T = unknown>(
  url: string,
  options?: { method?: string; body?: unknown; formData?: FormData }
): Promise<T> {
  let res: Response;
  if (options?.formData) {
    res = await fetch(url, { method: options.method ?? "POST", body: options.formData });
  } else {
    res = await fetch(url, {
      method: options?.method ?? (options?.body ? "POST" : "GET"),
      headers: options?.body ? { "Content-Type": "application/json" } : undefined,
      body: options?.body ? JSON.stringify(options.body) : undefined,
    });
  }
  const json = await res.json().catch(() => ({ ok: false, error: { message: "پاسخ نامعتبر سرور" } }));
  if (!json.ok) {
    const error = new Error(json?.error?.message ?? "خطای ناشناخته") as Error & { details?: unknown; status: number };
    error.details = json?.error?.details;
    error.status = res.status;
    throw error;
  }
  return json.data as T;
}

/**
 * تصویر محصول: اگر مسیر ذخیره‌شده در دیتابیس، تصویر واقعی (jpg/png) باشد همان استفاده می‌شود؛
 * در غیر این صورت (مکان‌نمای svg قدیمی یا خالی) تصویر واقعی SKU استفاده می‌شود.
 */
export function resolveProductImage(sku: string, mainImage?: string | null): string {
  if (mainImage && !mainImage.endsWith(".svg")) return mainImage;
  return `/products/${sku}.jpg`;
}

// ─── نمایش وضعیت ────────────────────────────────────────────

export const ORDER_STATUS_FA: Record<string, string> = {
  DRAFT: "پیش‌نویس",
  AWAITING_PAYMENT: "در انتظار پرداخت",
  AWAITING_CREDIT: "در انتظار تأیید اعتبار",
  CONFIRMED: "تأیید تجاری",
  PREPARING: "در حال آماده‌سازی",
  READY_TO_SHIP: "آماده ارسال",
  SHIPPED: "ارسال‌شده",
  DELIVERED: "تحویل‌شده",
  COMPLETED: "تکمیل‌شده",
  CANCELLED: "لغو‌شده",
  EXPIRED: "منقضی‌شده",
  RETURNED: "مرجوع‌شده",
};

export const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  AWAITING_PAYMENT: "bg-amber-100 text-amber-800",
  AWAITING_CREDIT: "bg-violet-100 text-violet-800",
  CONFIRMED: "bg-sky-100 text-sky-800",
  PREPARING: "bg-sky-100 text-sky-800",
  READY_TO_SHIP: "bg-sky-100 text-sky-800",
  SHIPPED: "bg-blue-100 text-blue-800",
  DELIVERED: "bg-emerald-100 text-emerald-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-rose-100 text-rose-800",
  EXPIRED: "bg-rose-100 text-rose-800",
  RETURNED: "bg-orange-100 text-orange-800",
  VERIFIED: "bg-emerald-100 text-emerald-800",
  FAILED: "bg-rose-100 text-rose-800",
  UNKNOWN: "bg-slate-100 text-slate-700",
  REDIRECTED: "bg-amber-100 text-amber-800",
  CREATED: "bg-slate-100 text-slate-700",
  REFUNDED: "bg-orange-100 text-orange-800",
  SETTLEMENT_PENDING: "bg-violet-100 text-violet-800",
  SUBMITTED: "bg-amber-100 text-amber-800",
  UNDER_REVIEW: "bg-sky-100 text-sky-800",
  ACTION_REQUIRED: "bg-yellow-100 text-yellow-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-rose-100 text-rose-800",
  PURCHASE_CONFIRMED: "bg-emerald-100 text-emerald-800",
  PENDING: "bg-amber-100 text-amber-800",
  PARTIAL: "bg-sky-100 text-sky-800",
  COMPLETE: "bg-emerald-100 text-emerald-800",
  DISCREPANCY: "bg-rose-100 text-rose-800",
  REQUESTED: "bg-amber-100 text-amber-800",
  RECEIVED: "bg-sky-100 text-sky-800",
  CLOSED: "bg-slate-100 text-slate-700",
  PAID: "bg-emerald-100 text-emerald-800",
  LATE: "bg-rose-100 text-rose-800",
  ADJUSTED: "bg-slate-100 text-slate-700",
  CANCELLED_R: "bg-rose-100 text-rose-800",
  PUBLISHED: "bg-emerald-100 text-emerald-800",
  REVIEW: "bg-amber-100 text-amber-800",
  OUT_OF_STOCK: "bg-slate-100 text-slate-600",
  INACTIVE: "bg-slate-100 text-slate-500",
  OK: "bg-emerald-100 text-emerald-800",
  ERROR: "bg-rose-100 text-rose-800",
  WARNING: "bg-amber-100 text-amber-800",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <span className={`badge ${STATUS_COLORS[status] ?? "bg-slate-100 text-slate-700"}`}>{label ?? status}</span>;
}

export const PRODUCT_LABELS: Record<string, string> = {
  DRAFT: "پیش‌نویس",
  REVIEW: "در حال بررسی",
  PUBLISHED: "منتشر‌شده",
  OUT_OF_STOCK: "ناموجود",
  INACTIVE: "غیرفعال",
};

export const RETURN_LABELS: Record<string, string> = {
  REQUESTED: "درخواست ثبت‌شده",
  UNDER_REVIEW: "در حال بررسی",
  APPROVED: "تأیید‌شده",
  REJECTED: "رد‌شده",
  RECEIVED: "کالا دریافت شد",
  REFUNDED: "برگشت وجه انجام شد",
  CLOSED: "بسته‌شده",
};

export const SETTLEMENT_LABELS: Record<string, string> = {
  PENDING: "در انتظار",
  PARTIAL: "ناقص",
  COMPLETE: "کامل",
  DISCREPANCY: "دارای مغایرت",
};

export const PAYMENT_FA: Record<string, string> = {
  CREATED: "ایجادشده",
  REDIRECTED: "هدایت‌شده به درگاه",
  AWAITING_RESULT: "در انتظار نتیجه",
  VERIFIED: "تأیید‌شده",
  FAILED: "ناموفق",
  UNKNOWN: "نامشخص",
  REFUNDED: "برگشت‌داده‌شده",
  SETTLEMENT_PENDING: "در انتظار تسویه شریک",
};

export const CREDIT_STATUS_FA: Record<string, string> = {
  SUBMITTED: "ارسال به شریک",
  UNDER_REVIEW: "در حال بررسی",
  ACTION_REQUIRED: "نیازمند اقدام مشتری",
  APPROVED: "تأیید‌شده",
  REJECTED: "رد‌شده",
  PURCHASE_CONFIRMED: "خرید نزد شریک تأیید شد",
  CANCELLED: "لغو‌شده",
  EXPIRED: "منقضی‌شده",
};

// ─── کارت محصول ─────────────────────────────────────────────

export type ProductCardData = {
  id: string;
  sku: string;
  nameFa: string;
  shortDesc: string | null;
  priceCash: number;
  priceMarket: number | null;
  mainImage: string | null;
  warrantyMonths: number | null;
  isHeavy?: boolean;
  available?: number;
  brand?: { name: string };
};

export function ProductCard({ p }: { p: ProductCardData }) {
  const off = p.priceMarket && p.priceMarket > p.priceCash
    ? Math.round(((p.priceMarket - p.priceCash) / p.priceMarket) * 100)
    : 0;
  const installment = Math.round((p.priceCash * 1.18) / 12 / 10); // نمونه نمایشی ۱۲ ماهه
  return (
    <Link href={`/products/${p.sku}`} className="card card-hover group flex flex-col overflow-hidden">
      <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-slate-50 to-indigo-50/60">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolveProductImage(p.sku, p.mainImage)}
          alt={p.nameFa}
          loading="lazy"
          className="h-full w-full object-contain p-4 transition duration-300 group-hover:scale-[1.05]"
        />
        {off > 0 && (
          <span className="absolute right-3 top-3 rounded-full bg-gradient-to-l from-rose-600 to-orange-500 px-2.5 py-1 text-[11px] font-black text-white shadow-lg shadow-rose-500/30">
            {faNum(off)}٪ تخفیف
          </span>
        )}
        {p.isHeavy && (
          <span className="absolute bottom-3 right-3 rounded-full bg-slate-900/70 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur">باربری حجیم</span>
        )}
        <span className="absolute bottom-3 left-3 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-black text-violet-700 shadow-sm backdrop-blur transition group-hover:bg-violet-600 group-hover:text-white">
          اقساطی
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold tracking-wide text-indigo-500">{p.brand?.name ?? p.sku}</span>
          {p.warrantyMonths ? (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">ضمانت {faNum(p.warrantyMonths)} ماهه</span>
          ) : null}
        </div>
        <div className="line-clamp-2 min-h-12 text-sm font-bold leading-6 text-slate-800 transition group-hover:text-indigo-700">{p.nameFa}</div>
        <div className="mt-auto pt-2">
          {p.priceMarket && off > 0 && (
            <div className="text-xs text-slate-400 line-through">{formatToman(p.priceMarket)}</div>
          )}
          <div className="text-base font-black text-slate-900">{formatToman(p.priceCash)}</div>
          <div className="mt-0.5 text-[11px] font-bold text-violet-600">قسط ماهانه از {formatToman(installment)}</div>
        </div>
      </div>
    </Link>
  );
}

// ─── راهنمای ۴ گام خرید اقساطی ──────────────────────────────

const STEP_ICONS: Record<string, string> = {
  cart: "M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.29 2.29A1 1 0 0 0 5.41 17H17M9 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm8 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z",
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  truck: "M1 3h15v13H1zM16 8h4l3 3v5h-7M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm13 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
};

export function InstallmentSteps() {
  const steps = [
    { icon: "cart", t: "انتخاب کالا و طرح", d: "کالای موردنظر را انتخاب کنید؛ طرح‌های اقساط، پیش‌پرداخت و مبلغ هر قسط را همان‌جا ببینید و مدت را انتخاب کنید." },
    { icon: "send", t: "ثبت درخواست اعتبار", d: "در تسویه‌حساب، روش «خرید اقساطی» را بزنید؛ درخواست شما برای بررسی به شریک اعتباری ارسال می‌شود." },
    { icon: "shield", t: "بررسی و تأیید شریک", d: "وضعیت بررسی به‌صورت زنده در «سفارش‌های من» به‌روز می‌شود؛ تا پیش از تأیید، خرید قطعی نیست." },
    { icon: "truck", t: "تحویل کالا و اقساط", d: "پس از تأیید، کالا ارسال می‌شود و جدول اقساط ماهانه شما صادر می‌گردد؛ هر قسط را در موعدش پرداخت کنید." },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <div key={s.t} className="card card-hover relative overflow-hidden p-5">
          <span className="pointer-events-none absolute -left-4 -top-6 select-none text-[88px] font-black leading-none text-slate-100">
            {new Intl.NumberFormat("fa-IR").format(i + 1)}
          </span>
          <div className="relative">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/25">
              <Icon d={STEP_ICONS[s.icon]} className="h-6 w-6" />
            </span>
            <div className="font-black text-slate-900">
              {i + 1}. {s.t}
            </div>
            <p className="mt-2 text-[13px] leading-6 text-slate-500">{s.d}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── استپر مراحل (تسویه‌حساب و ...) ────────────────────────

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="no-scrollbar mb-6 overflow-x-auto">
      <div className="flex min-w-max items-center">
        {steps.map((s, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <div key={s} className="flex items-center">
              <div className="flex items-center gap-2">
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-black transition ${
                    done
                      ? "bg-emerald-500 text-white shadow shadow-emerald-500/30"
                      : active
                        ? "bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/30"
                        : "bg-white text-slate-400 ring-1 ring-slate-200"
                  }`}
                >
                  {done ? "✓" : new Intl.NumberFormat("fa-IR").format(i + 1)}
                </span>
                <span className={`text-xs font-bold ${active ? "text-indigo-700" : done ? "text-emerald-700" : "text-slate-400"} whitespace-nowrap`}>
                  {s}
                </span>
              </div>
              {i < steps.length - 1 && <span className={`mx-3 h-0.5 w-8 rounded ${done ? "bg-emerald-400" : "bg-slate-200"}`} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── نمودار خطی SVG ─────────────────────────────────────────

export function PriceChart({
  cash,
  market,
  height = 220,
}: {
  cash: { t: string; amount: number }[];
  market: { t: string; amount: number }[];
  height?: number;
}) {
  const data = useMemo(() => {
    const all = [...cash, ...market].map((d) => d.amount);
    if (all.length === 0) return null;
    const min = Math.min(...all) * 0.97;
    const max = Math.max(...all) * 1.03;
    const times = [...new Set([...cash, ...market].map((d) => d.t))].sort();
    const x = (t: string) => (times.indexOf(t) / Math.max(1, times.length - 1)) * 100;
    const y = (a: number) => ((max - a) / (max - min || 1)) * 100;
    const toPath = (arr: { t: string; amount: number }[]) =>
      arr.map((d, i) => `${i === 0 ? "M" : "L"}${x(d.t).toFixed(2)},${y(d.amount).toFixed(2)}`).join(" ");
    return { cashPath: toPath(cash), marketPath: toPath(market), min, max, hasMarket: market.length > 0 };
  }, [cash, market]);

  if (!data) return <div className="py-8 text-center text-sm text-slate-400">داده‌ای برای نمایش وجود ندارد</div>;

  return (
    <div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: "100%", height }}>
        <defs>
          <linearGradient id="cashFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4f46e5" stopOpacity="0.18" />
            <stop offset="1" stopColor="#4f46e5" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[20, 40, 60, 80].map((yy) => (
          <line key={yy} x1="0" y1={yy} x2="100" y2={yy} stroke="#e2e8f0" strokeWidth="0.4" />
        ))}
        {data.hasMarket && (
          <path d={data.marketPath} fill="none" stroke="#f59e0b" strokeWidth="1" strokeDasharray="2 1.5" vectorEffect="non-scaling-stroke" />
        )}
        <path d={data.cashPath} fill="none" stroke="#4f46e5" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-2 flex items-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1"><i className="inline-block h-1 w-4 rounded bg-indigo-600" /> قیمت فروشگاه</span>
        {data.hasMarket && (
          <span className="flex items-center gap-1"><i className="inline-block h-1 w-4 rounded bg-amber-500" /> قیمت بازار</span>
        )}
        <span className="mr-auto">
          کمینه: {formatToman(data.min)} — بیشینه: {formatToman(data.max)}
        </span>
      </div>
    </div>
  );
}

// ─── هوک سبد ────────────────────────────────────────────────

export function useCartCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    fetch("/api/v1/carts/current")
      .then((r) => r.json())
      .then((d) => setCount(d?.data?.count ?? 0))
      .catch(() => {});
  }, []);
  return count;
}
