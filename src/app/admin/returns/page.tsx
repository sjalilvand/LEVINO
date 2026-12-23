"use client";

import { useEffect, useState } from "react";
import { api, formatToman, faDateTime, StatusBadge, RETURN_LABELS } from "@/components/ui";

type ReturnRow = {
  id: string; code: string; reason: string; status: string; createdAt: string; debtAdjusted: boolean;
  order: { code: string; method: string; status: string; total: number };
  items: { id: string; qty: number; nameFa?: string; sku?: string }[];
};

export default function AdminReturnsPage() {
  const [returns, setReturns] = useState<ReturnRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const d = await api<{ returns: ReturnRow[] }>("/api/v1/admin/returns");
    setReturns(d.returns);
  }
  useEffect(() => { load(); }, []);

  async function decide(id: string, decision: string) {
    setMsg(null);
    try {
      await api("/api/v1/admin/returns", { method: "PATCH", body: { id, decision } });
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function refund(r: ReturnRow) {
    setMsg(null);
    const isCredit = r.order.method === "INSTALLMENT";
    if (isCredit && !confirm("اصلاح بدهی و اقساط نزد شریک اعتباری انجام شد؟ بدون این تأیید، برگشت وجه مجاز نیست (کنترل حیاتی سند).")) return;
    try {
      await api(`/api/v1/admin/returns/${r.id}/refund`, { body: { debtAdjusted: isCredit } });
      setMsg(`مرجوعی ${r.code} تکمیل شد`);
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-slate-800">مرجوعی‌ها</h1>
      {msg && <div className="rounded-xl bg-slate-100 px-4 py-2 text-sm text-slate-700">{msg}</div>}

      <div className="space-y-3">
        {returns.map((r) => (
          <div key={r.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <b className="text-slate-800">{r.code}</b>
                <span className="text-xs text-slate-400"> — سفارش {r.order.code} ({r.order.method === "CASH" ? "نقدی" : "اقساطی"})</span>
                <div className="mt-1 text-xs text-slate-500">{r.reason}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={r.status} label={RETURN_LABELS[r.status] ?? r.status} />
                <span className="text-xs text-slate-400">{faDateTime(r.createdAt)}</span>
              </div>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              اقلام: {r.items.map((i) => `${i.nameFa ?? i.sku} × ${i.qty}`).join(" ، ")}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {r.status === "REQUESTED" && (
                <>
                  <button onClick={() => decide(r.id, "approve")} className="btn-primary btn-sm">تأیید</button>
                  <button onClick={() => decide(r.id, "reject")} className="btn-danger btn-sm">رد</button>
                </>
              )}
              {r.status === "APPROVED" && (
                <button onClick={() => decide(r.id, "received")} className="btn-outline btn-sm">دریافت کالا</button>
              )}
              {["APPROVED", "RECEIVED"].includes(r.status) && (
                <button onClick={() => refund(r)} className="btn-primary btn-sm">
                  {r.order.method === "INSTALLMENT" ? "برگشت وجه با اصلاح بدهی شریک" : "برگشت وجه"}
                </button>
              )}
              {r.status === "REFUNDED" && (
                <span className="text-xs text-emerald-700">
                  تکمیل شد {r.debtAdjusted && "— بدهی نزد شریک اصلاح شد"}
                </span>
              )}
            </div>
          </div>
        ))}
        {returns.length === 0 && <div className="card p-8 text-center text-slate-400">درخواست مرجوعی ثبت نشده است</div>}
      </div>

      <div className="rounded-xl bg-amber-50 p-4 text-xs leading-6 text-amber-800">
        کنترل حیاتی سند: برگشت وجه سفارش‌های اعتباری بدون اصلاح بدهی و اقساط نزد شریک اعتباری ممنوع است؛
        توقف اقساط پیش از تأیید رسمی شریک وعده داده نمی‌شود.
      </div>
    </div>
  );
}
