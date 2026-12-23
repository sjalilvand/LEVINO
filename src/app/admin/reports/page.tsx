"use client";

import { useEffect, useState } from "react";
import { api, formatToman, faNum, faDateTime, StatusBadge, SETTLEMENT_LABELS } from "@/components/ui";

type Summary = {
  orders: { byStatus: { status: string; count: number }[]; total: number };
  revenue: { total: number; today: number; month: number };
  topProducts: { name: string; sku: string; revenue: number; qty: number }[];
};
type Settlement = {
  id: string; providerRef: string; type: string; expectedAmount: number; settledAmount: number | null;
  dueDate: string | null; status: string; note: string | null;
  payment: { provider: string; method: string; status: string } | null;
};
type ByProvider = { providerRef: string; expected: number; pending: number; discrepancy: number; complete: number };

export default function AdminReportsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [byProvider, setByProvider] = useState<ByProvider[]>([]);
  const [edit, setEdit] = useState<{ id: string; settledAmount: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const [s, st] = await Promise.all([
      api<Summary>("/api/v1/admin/reports/summary"),
      api<{ settlements: Settlement[]; byProvider: ByProvider[] }>("/api/v1/admin/reports/settlements"),
    ]);
    setSummary(s);
    setSettlements(st.settlements);
    setByProvider(st.byProvider);
  }
  useEffect(() => { load(); }, []);

  async function saveSettlement() {
    if (!edit) return;
    setMsg(null);
    try {
      await api("/api/v1/admin/reports/settlements", {
        body: { id: edit.id, settledAmount: edit.settledAmount || undefined, status: "COMPLETE" },
      });
      setMsg("وضعیت تسویه ثبت شد؛ مغایرت مبلغ به‌صورت خودکار علامت‌گذاری می‌شود");
      setEdit(null);
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-black text-slate-800">گزارش‌ها، تسویه و مغایرت‌گیری</h1>
      {msg && <div className="rounded-xl bg-slate-100 px-4 py-2 text-sm text-slate-700">{msg}</div>}

      {/* تسویه بر اساس شریک */}
      <div className="grid gap-3 sm:grid-cols-3">
        {byProvider.map((b) => (
          <div key={b.providerRef} className="card p-5">
            <b className="text-slate-800">{b.providerRef}</b>
            <div className="mt-2 space-y-1 text-sm text-slate-600">
              <div>مبلغ قابل تسویه: <b>{formatToman(b.expected)}</b></div>
              <div>در انتظار: {faNum(b.pending)} — کامل: {faNum(b.complete)} — مغایرت: {faNum(b.discrepancy)}</div>
            </div>
          </div>
        ))}
        {byProvider.length === 0 && <div className="card p-5 text-sm text-slate-400">تسویه‌ای ثبت نشده است</div>}
      </div>

      <div className="card overflow-x-auto">
        <h2 className="p-5 pb-3 font-black text-slate-800">ریز تسویه‌ها (چهار منبع تطبیق: سفارش، تراکنش شریک، گزارش تسویه، گردش بانک)</h2>
        <table className="w-full min-w-[860px]">
          <thead className="bg-slate-50">
            <tr><th className="th">شریک</th><th className="th">نوع</th><th className="th">مبلغ قابل تسویه</th><th className="th">وصول‌شده</th><th className="th">سررسید</th><th className="th">وضعیت</th><th className="th">اقدام</th></tr>
          </thead>
          <tbody>
            {settlements.map((s) => (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="td" dir="ltr">{s.providerRef}</td>
                <td className="td">{s.type === "CREDIT" ? "اعتباری" : "درگاه"}</td>
                <td className="td font-bold">{formatToman(s.expectedAmount)}</td>
                <td className="td">{s.settledAmount ? formatToman(s.settledAmount) : "—"}</td>
                <td className="td text-xs">{s.dueDate ? faDateTime(s.dueDate) : "—"}</td>
                <td className="td"><StatusBadge status={s.status} label={SETTLEMENT_LABELS[s.status] ?? s.status} /></td>
                <td className="td">
                  {s.status !== "COMPLETE" && (
                    <button onClick={() => setEdit({ id: s.id, settledAmount: s.settledAmount ? String(s.settledAmount / 10) : String(s.expectedAmount / 10) })} className="btn-outline btn-sm">
                      ثبت وصول
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {settlements.length === 0 && <tr><td className="td" colSpan={7}>موردی نیست</td></tr>}
          </tbody>
        </table>
      </div>

      {edit && (
        <div className="card space-y-3 p-5">
          <h3 className="font-black text-slate-800">ثبت وجه وصول‌شده</h3>
          <div className="flex flex-wrap gap-2">
            <input className="input max-w-56" inputMode="numeric" placeholder="مبلغ وصول‌شده (تومان)" value={edit.settledAmount} onChange={(e) => setEdit({ ...edit, settledAmount: e.target.value })} />
            <button onClick={saveSettlement} className="btn-primary">ثبت</button>
            <button onClick={() => setEdit(null)} className="btn-outline">انصراف</button>
          </div>
          <p className="text-xs text-slate-400">
            اگر مبلغ وصول‌شده کمتر از مبلغ قابل تسویه باشد، وضعیت «ناقص/مغایرت» ثبت می‌شود و مسئول پیگیری باید بررسی کند.
          </p>
        </div>
      )}

      {/* خلاصه فروش */}
      {summary && (
        <div className="card p-5">
          <h3 className="mb-3 font-black text-slate-800">خلاصه فروش و سود مشارکت</h3>
          <table className="w-full">
            <thead><tr className="border-b border-slate-100"><th className="th">کالا</th><th className="th">تعداد</th><th className="th">درآمد</th></tr></thead>
            <tbody>
              {summary.topProducts.map((p) => (
                <tr key={p.sku} className="border-b border-slate-50 text-sm">
                  <td className="td">{p.name}</td>
                  <td className="td">{faNum(p.qty)}</td>
                  <td className="td font-bold">{formatToman(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
