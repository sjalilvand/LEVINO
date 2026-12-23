"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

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
    <Link href={`/products/${p.sku}`} className="card group flex flex-col overflow-hidden transition hover:shadow-md">
      <div className="relative aspect-square overflow-hidden bg-slate-50">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.mainImage ?? "/products/GEN-000.svg"} alt={p.nameFa} className="h-full w-full object-cover transition group-hover:scale-105" />
        {off > 0 && (
          <span className="absolute top-2 right-2 rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
            {faNum(off)}٪ تخفیف
          </span>
        )}
        {p.isHeavy && (
          <span className="absolute bottom-2 right-2 rounded-full bg-slate-900/70 px-2 py-0.5 text-[11px] text-white">باربری حجیم</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <div className="text-xs text-slate-400">{p.brand?.name ?? p.sku}</div>
        <div className="line-clamp-2 text-sm font-bold leading-6 text-slate-800">{p.nameFa}</div>
        {p.warrantyMonths ? (
          <div className="text-xs text-emerald-700">ضمانت {faNum(p.warrantyMonths)} ماهه</div>
        ) : null}
        <div className="mt-auto pt-2">
          {p.priceMarket && off > 0 && (
            <div className="text-xs text-slate-400 line-through">{formatToman(p.priceMarket)}</div>
          )}
          <div className="text-base font-black text-slate-900">{formatToman(p.priceCash)}</div>
          <div className="text-[11px] text-violet-600">یا از {formatToman(installment)} در ماه</div>
        </div>
      </div>
    </Link>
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
            <stop offset="0" stopColor="#059669" stopOpacity="0.18" />
            <stop offset="1" stopColor="#059669" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[20, 40, 60, 80].map((yy) => (
          <line key={yy} x1="0" y1={yy} x2="100" y2={yy} stroke="#e2e8f0" strokeWidth="0.4" />
        ))}
        {data.hasMarket && (
          <path d={data.marketPath} fill="none" stroke="#f59e0b" strokeWidth="1" strokeDasharray="2 1.5" vectorEffect="non-scaling-stroke" />
        )}
        <path d={data.cashPath} fill="none" stroke="#059669" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-2 flex items-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1"><i className="inline-block h-1 w-4 rounded bg-emerald-600" /> قیمت فروشگاه</span>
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
