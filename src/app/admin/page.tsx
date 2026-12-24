"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, formatToman, faNum, faDateTime, ORDER_STATUS_FA, StatusBadge } from "@/components/ui";

type Summary = {
  orders: { byStatus: { status: string; count: number }[]; total: number };
  revenue: { total: number; today: number; month: number };
  topProducts: { name: string; sku: string; revenue: number; qty: number }[];
  lowStock: { sku: string; name: string; available: number }[];
  creditFunnel: { status: string; count: number }[];
  pendingReturns: number;
};

type Overview = {
  pendingReviews: number; unreadChatThreads: number; activePriceAlerts: number;
  openReturns: number; walletTotal: number; loyaltyIssued: number;
};

const CREDIT_FA: Record<string, string> = {
  SUBMITTED: "ارسال به شریک", UNDER_REVIEW: "در بررسی", ACTION_REQUIRED: "اقدام مشتری",
  APPROVED: "تأیید‌شده", REJECTED: "رد‌شده", PURCHASE_CONFIRMED: "خرید تأیید شد",
  CANCELLED: "لغو", EXPIRED: "منقضی",
};

export default function AdminDashboard() {
  const [s, setS] = useState<Summary | null>(null);
  const [ov, setOv] = useState<Overview | null>(null);

  useEffect(() => {
    api<Summary>("/api/v1/admin/reports/summary").then(setS).catch(() => {});
    api<Overview>("/api/v1/admin/overview").then(setOv).catch(() => {});
  }, []);

  const statCards = [
    { title: "درآمد تأییدشده (کل)", value: s ? formatToman(s.revenue.total) : "…", cls: "bg-emerald-600" },
    { title: "فروش امروز", value: s ? formatToman(s.revenue.today) : "…", cls: "bg-sky-600" },
    { title: "فروش ۳۰ روز", value: s ? formatToman(s.revenue.month) : "…", cls: "bg-violet-600" },
    { title: "کل سفارش‌ها", value: s ? faNum(s.orders.total) : "…", cls: "bg-slate-700" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-black text-slate-800">داشبورد مدیریت</h1>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((c) => (
          <div key={c.title} className={`rounded-2xl ${c.cls} p-5 text-white shadow`}>
            <div className="text-xs opacity-80">{c.title}</div>
            <div className="mt-2 text-lg font-black">{c.value}</div>
          </div>
        ))}
      </div>

      {/* نمای قابلیت‌های تعاملی مشتری (الهام دیجی‌کالا/ترب/باسلام) */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/admin/reviews" className="card card-hover flex items-center justify-between p-4">
          <div><div className="text-xs font-bold text-slate-400">نظرات در انتظار تعدیل</div><div className="mt-1 text-lg font-black text-amber-600">{ov ? faNum(ov.pendingReviews) : "…"}</div></div>
          <span className="text-2xl">⭐</span>
        </Link>
        <Link href="/admin/chat" className="card card-hover flex items-center justify-between p-4">
          <div><div className="text-xs font-bold text-slate-400">پیام پاسخ‌داده‌نشده مشتریان</div><div className="mt-1 text-lg font-black text-violet-600">{ov ? faNum(ov.unreadChatThreads) : "…"}</div></div>
          <span className="text-2xl">💬</span>
        </Link>
        <div className="card flex items-center justify-between p-4">
          <div><div className="text-xs font-bold text-slate-400">هشدار قیمت فعال (زنگوله)</div><div className="mt-1 text-lg font-black text-indigo-600">{ov ? faNum(ov.activePriceAlerts) : "…"}</div></div>
          <span className="text-2xl">🔔</span>
        </div>
        <div className="card flex items-center justify-between p-4">
          <div><div className="text-xs font-bold text-slate-400">مجموع موجودی کیف پول‌ها</div><div className="mt-1 text-lg font-black text-emerald-600">{ov ? formatToman(ov.walletTotal) : "…"}</div></div>
          <span className="text-2xl">👛</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 font-black text-slate-800">سفارش‌ها بر اساس وضعیت</h2>
          <div className="space-y-2">
            {s?.orders.byStatus.map((g) => (
              <div key={g.status} className="flex items-center justify-between text-sm">
                <StatusBadge status={g.status} label={ORDER_STATUS_FA[g.status] ?? g.status} />
                <b>{faNum(g.count)}</b>
              </div>
            ))}
            {!s && <div className="h-20 animate-pulse rounded-xl bg-slate-100" />}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 font-black text-slate-800">قیف اعتبار (بخش ۱۷ سند)</h2>
          <div className="space-y-2">
            {s?.creditFunnel.map((g) => (
              <div key={g.status} className="flex items-center justify-between text-sm">
                <span className="text-slate-600">{CREDIT_FA[g.status] ?? g.status}</span>
                <b>{faNum(g.count)}</b>
              </div>
            ))}
            {!s && <div className="h-20 animate-pulse rounded-xl bg-slate-100" />}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 font-black text-slate-800">پرفروش‌ترین کالاها (سود مشارکت)</h2>
          <table className="w-full">
            <tbody>
              {s?.topProducts.map((p) => (
                <tr key={p.sku} className="border-b border-slate-50 text-sm">
                  <td className="py-2">{p.name}</td>
                  <td className="py-2 text-left text-xs text-slate-400">{faNum(p.qty)} عدد</td>
                  <td className="py-2 text-left font-bold">{formatToman(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 flex items-center justify-between font-black text-slate-800">
            هشدار کم‌موجودی (انبار مرکزی)
            <Link href="/admin/products" className="text-xs font-bold text-emerald-700">مدیریت موجودی ←</Link>
          </h2>
          {s?.lowStock.length ? (
            <div className="space-y-2 text-sm">
              {s.lowStock.map((p) => (
                <div key={p.sku} className="flex items-center justify-between">
                  <span>{p.name}</span>
                  <span className={`badge ${p.available === 0 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}>
                    {faNum(p.available)} عدد
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-slate-400">موجودی همه کالاها مطلوب است</div>
          )}
          {s && s.pendingReturns > 0 && (
            <Link href="/admin/returns" className="mt-4 block rounded-xl bg-orange-50 px-4 py-2 text-sm font-bold text-orange-700">
              {faNum(s.pendingReturns)} درخواست مرجوعی در انتظار بررسی
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
