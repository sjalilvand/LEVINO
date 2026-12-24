"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, faDateTime } from "@/components/ui";

type Notif = {
  id: string; type: string; title: string; body: string | null; link: string | null;
  readAt: string | null; createdAt: string;
};

const TYPE_LABEL: Record<string, { label: string; cls: string }> = {
  ORDER: { label: "سفارش", cls: "bg-sky-50 text-sky-700" },
  PRICE_DROP: { label: "کاهش قیمت", cls: "bg-amber-50 text-amber-700" },
  STOCK_BACK: { label: "موجود شد", cls: "bg-emerald-50 text-emerald-700" },
  CHAT: { label: "پیام پشتیبانی", cls: "bg-violet-50 text-violet-700" },
  LOYALTY: { label: "امتیاز", cls: "bg-fuchsia-50 text-fuchsia-700" },
  WALLET: { label: "کیف پول", cls: "bg-emerald-50 text-emerald-700" },
  REVIEW: { label: "نظر", cls: "bg-slate-100 text-slate-600" },
  SYSTEM: { label: "سیستم", cls: "bg-slate-100 text-slate-600" },
};

export default function NotificationsPage() {
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const d = await api<{ notifications: Notif[]; unread: number }>("/api/v1/me/notifications");
      setItems(d.notifications);
      setUnread(d.unread);
    } catch { /* وارد نشده */ }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function markAll() {
    await api("/api/v1/me/notifications", { body: { all: true } });
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-black text-slate-900">اعلان‌ها و پیام‌ها</h1>
        {unread > 0 && (
          <button onClick={markAll} className="btn-outline btn-sm">
            علامت‌گذاری همه به‌عنوان خوانده‌شده ({new Intl.NumberFormat("fa-IR").format(unread)})
          </button>
        )}
      </div>

      {loading ? (
        <div className="card p-10 text-center text-slate-400">در حال بارگذاری…</div>
      ) : items.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-4xl">🔔</div>
          <div className="mt-3 font-black text-slate-700">هنوز اعلانی ندارید</div>
          <p className="mt-2 text-sm text-slate-400">اعلان‌های وضعیت سفارش، کاهش قیمت کالاهای موردعلاقه، پاسخ پشتیبانی و امتیازها اینجا دیده می‌شود.</p>
          <Link href="/products" className="btn-primary mt-4 inline-flex">رفتن به فروشگاه</Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const t = TYPE_LABEL[n.type] ?? TYPE_LABEL.SYSTEM;
            const inner = (
              <div className={`card card-hover flex items-start gap-3 p-4 transition ${n.readAt ? "opacity-70" : "border-r-4 border-r-indigo-500"}`}>
                <span className={`badge shrink-0 ${t.cls}`}>{t.label}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <b className={`text-sm ${n.readAt ? "text-slate-600" : "text-slate-900"}`}>{n.title}</b>
                    <span className="shrink-0 text-[11px] text-slate-400">{faDateTime(n.createdAt)}</span>
                  </div>
                  {n.body && <p className="mt-1 text-xs leading-6 text-slate-500">{n.body}</p>}
                </div>
              </div>
            );
            return n.link ? (
              <Link key={n.id} href={n.link} onClick={() => api("/api/v1/me/notifications", { body: { ids: [n.id] } }).catch(() => {})}>
                {inner}
              </Link>
            ) : (
              <div key={n.id}>{inner}</div>
            );
          })}
        </div>
      )}
    </div>
  );
}
