"use client";

import { useEffect, useState } from "react";
import { api, faNum, faDateTime, StatusBadge } from "@/components/ui";

type Review = {
  id: string; quality: number; value: number; ease: number; overall: number; body: string;
  isVerifiedBuyer: boolean; status: string; createdAt: string;
  user: { name: string | null; phone: string };
  product: { sku: string; nameFa: string };
};

const STATUS_FA: Record<string, string> = { PENDING: "در انتظار", APPROVED: "تأییدشده", REJECTED: "ردشده" };

export default function AdminReviewsPage() {
  const [items, setItems] = useState<Review[]>([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [tab, setTab] = useState("PENDING");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const d = await api<{ reviews: Review[]; counts: typeof counts }>(`/api/v1/admin/reviews?status=${tab}`);
    setItems(d.reviews);
    setCounts(d.counts);
    setSelected(new Set());
  }
  useEffect(() => { load(); }, [tab]);

  async function moderate(id: string, status: "APPROVED" | "REJECTED") {
    try {
      const r = await api<{ updated: number }>(`/api/v1/admin/reviews/${id}`, { method: "PATCH", body: { status } });
      setMsg(status === "APPROVED" ? "نظر تأیید و منتشر شد و امتیاز مشتری ثبت شد." : "نظر رد شد.");
      await load();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  async function bulk(action: "approve" | "reject") {
    if (selected.size === 0) return;
    try {
      const r = await api<{ updated: number }>("/api/v1/admin/reviews", { body: { ids: [...selected], action } });
      setMsg(`${faNum(r.updated)} نظر ${action === "approve" ? "تأیید" : "رد"} شد.`);
      await load();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-black text-slate-800">تعدیل نظرات</h1>
        <div className="flex gap-2 text-xs">
          {(["PENDING", "APPROVED", "REJECTED"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setTab(s)}
              className={`rounded-xl px-3 py-2 font-bold transition ${tab === s ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
            >
              {STATUS_FA[s]} ({faNum(tab === s ? items.length : counts[s === "PENDING" ? "pending" : s === "APPROVED" ? "approved" : "rejected"])})
            </button>
          ))}
        </div>
      </div>

      {tab === "PENDING" && items.length > 0 && (
        <div className="flex gap-2">
          <button onClick={() => bulk("approve")} disabled={selected.size === 0} className="btn-primary btn-sm disabled:opacity-40">تأیید موارد انتخابی ({faNum(selected.size)})</button>
          <button onClick={() => bulk("reject")} disabled={selected.size === 0} className="btn-outline btn-sm text-rose-600 disabled:opacity-40">رد موارد انتخابی</button>
        </div>
      )}

      {msg && <div className="rounded-xl bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-700">{msg}</div>}

      {items.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-400">موردی در این وضعیت نیست</div>
      ) : (
        <div className="space-y-3">
          {items.map((r) => (
            <div key={r.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm">
                  {tab === "PENDING" && (
                    <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} className="h-4 w-4 accent-emerald-600" />
                  )}
                  <b className="text-slate-800">{r.user.name ?? r.user.phone}</b>
                  <span className="text-xs text-slate-400" dir="ltr">{r.user.phone}</span>
                  {r.isVerifiedBuyer && <span className="badge bg-emerald-50 text-emerald-700">خریدار واقعی</span>}
                </label>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">{r.product.sku}</span>
                  <span className="badge bg-slate-100 text-slate-600">★ {faNum(r.overall)} از ۵</span>
                  <span className="text-slate-400">{faDateTime(r.createdAt)}</span>
                  <StatusBadge status={r.status} label={STATUS_FA[r.status]} />
                </div>
              </div>
              <div className="mt-1 text-xs text-slate-500">کالا: <b>{r.product.nameFa}</b> — کیفیت {faNum(r.quality)} | ارزش {faNum(r.value)} | سهولت {faNum(r.ease)}</div>
              <p className="mt-2 text-sm leading-7 text-slate-700">{r.body}</p>
              {r.status === "PENDING" && (
                <div className="mt-3 flex gap-2">
                  <button onClick={() => moderate(r.id, "APPROVED")} className="btn-primary btn-sm">تأیید و انتشار (+۲۰ امتیاز به مشتری)</button>
                  <button onClick={() => moderate(r.id, "REJECTED")} className="btn-outline btn-sm text-rose-600">رد نظر</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
