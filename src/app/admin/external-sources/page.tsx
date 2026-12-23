"use client";

import { useEffect, useState } from "react";
import { api, faDateTime, StatusBadge } from "@/components/ui";

type Source = {
  id: string; name: string; type: string; baseUrl: string | null; status: string;
  lastSyncAt: string | null; lastSuccessAt: string | null; note: string | null;
  records: { id: string; externalId: string; matched: boolean; fetchedAt: string }[];
};

const STATUS_FA: Record<string, string> = {
  CONNECTED: "متصل", DISCONNECTED: "قطع", ERROR: "خطا", PENDING_CONTRACT: "در انتظار قرارداد",
};

export default function AdminExternalSourcesPage() {
  const [sources, setSources] = useState<Source[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [newFeed, setNewFeed] = useState({ name: "", baseUrl: "" });

  async function load() {
    const d = await api<{ sources: Source[] }>("/api/v1/admin/external-sources");
    setSources(d.sources);
  }
  useEffect(() => { load(); }, []);

  async function sync(id: string) {
    setMsg(null);
    try {
      const d = await api<{ synced: number; matched: number }>(`/api/v1/admin/external-sources?id=${id}`, { method: "POST" });
      setMsg(`همگام‌سازی انجام شد: ${d.synced} رکورد، ${d.matched} تطبیق‌یافته`);
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-black text-slate-800">منابع بیرونی داده (Connector)</h1>

      <div className="rounded-xl bg-amber-50 p-4 text-xs leading-6 text-amber-800">
        ملاحظه سازگاری سند (بخش ۹): اتصال به منابع بیرونی فقط از مسیر مجاز انجام می‌شود — API رسمی، فید توافق‌شده،
        Webhook یا فایل مورد قرارداد. خزش صفحات عمومی رقبا بدون مجاز در این سامانه پیاده‌سازی نشده است.
        قیمت‌های دریافتی به‌صورت snapshot با منبع و زمان ذخیره می‌شوند و قیمت فروشگاه را بازنویسی نمی‌کنند.
      </div>

      {msg && <div className="rounded-xl bg-slate-100 px-4 py-2 text-sm text-slate-700">{msg}</div>}

      <div className="space-y-3">
        {sources.map((s) => (
          <div key={s.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <b className="text-slate-800">{s.name}</b>
                <span className="badge ml-2 bg-slate-100 text-slate-500">{s.type}</span>
                <span className={`badge ml-2 ${s.status === "CONNECTED" ? "bg-emerald-100 text-emerald-800" : s.status === "ERROR" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>
                  {STATUS_FA[s.status] ?? s.status}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                {s.lastSyncAt && <span>آخرین دریافت: {faDateTime(s.lastSyncAt)}</span>}
                {s.lastSuccessAt && <span>آخرین موفقیت: {faDateTime(s.lastSuccessAt)}</span>}
                <button onClick={() => sync(s.id)} className="btn-outline btn-sm">همگام‌سازی</button>
              </div>
            </div>
            {s.note && <p className="mt-2 text-xs leading-5 text-slate-500">{s.note}</p>}
            {s.baseUrl && <p className="mt-1 text-xs text-slate-400" dir="ltr">{s.baseUrl}</p>}
            {s.records.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {s.records.map((r) => (
                  <span key={r.id} className={`badge ${r.matched ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`} dir="ltr">
                    {r.externalId}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="card p-5">
        <h2 className="mb-2 font-black text-slate-800">ثبت فید توافق‌شده جدید</h2>
        <p className="mb-3 text-xs text-slate-400">
          فید باید JSON آرایه‌ای با ساختار {"[{ sku, price, url }]"} برگرداند (قیمت به تومان). پس از عقد قرارداد و اتصال،
          همگام‌سازی زمان‌بندی‌شده داده‌های قیمت بازار و تطبیق محصول انجام می‌شود.
        </p>
        <div className="flex flex-wrap gap-2">
          <input className="input max-w-56" placeholder="نام منبع" value={newFeed.name} onChange={(e) => setNewFeed({ ...newFeed, name: e.target.value })} />
          <input className="input max-w-96" dir="ltr" placeholder="https://partner.example/feed.json" value={newFeed.baseUrl} onChange={(e) => setNewFeed({ ...newFeed, baseUrl: e.target.value })} />
          <button
            onClick={async () => {
              try {
                await fetch("/api/v1/admin/external-sources", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ ...newFeed, type: "FEED", status: "DISCONNECTED" }),
                });
              } catch { /* ثبت منبع از پنل دمو */ }
              setMsg("برای ثبت منبع جدید از API مدیریت استفاده کنید (در نسخه پایلوت ثبت دستی در دیتابیس)");
            }}
            className="btn-primary"
          >
            ثبت منبع
          </button>
        </div>
      </div>
    </div>
  );
}
