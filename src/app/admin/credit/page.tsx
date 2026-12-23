"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, formatToman, faNum, StatusBadge } from "@/components/ui";

type Provider = {
  id: string; code: string; name: string; active: boolean; note: string | null;
  plans: { id: string; title: string; minAmount: number; maxAmount: number; downPaymentPercent: number; monthsOptions: string; feePercent: number; serviceFee: number; active: boolean; priority: number }[];
  applicationsCount: number;
};
type Application = {
  id: string; status: string; months: number; financedAmount: number; monthlyInstallment: number; totalPayable: number;
  provider: { name: string; code: string }; plan: { title: string };
  order: { code: string; status: string; total: number };
  externalRef: string | null;
  schedule: { id: string; monthNo: number; amount: number; dueDate: string; status: string }[];
};

const CREDIT_FA: Record<string, string> = {
  SUBMITTED: "ارسال به شریک", UNDER_REVIEW: "در بررسی", ACTION_REQUIRED: "اقدام مشتری",
  APPROVED: "تأیید‌شده", REJECTED: "رد‌شده", PURCHASE_CONFIRMED: "خرید تأیید شد",
  CANCELLED: "لغو‌شده", EXPIRED: "منقضی",
};

export default function AdminCreditPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [newPlan, setNewPlan] = useState({ providerId: "", title: "", minAmount: "", maxAmount: "", downPaymentPercent: 20, months: "3,6,9,12", feePercent: 18, serviceFee: "200000" });
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const [p, a] = await Promise.all([
      api<{ providers: Provider[] }>("/api/v1/admin/credit/plans"),
      api<{ applications: Application[] }>("/api/v1/admin/credit/applications"),
    ]);
    setProviders(p.providers);
    setApplications(a.applications);
  }
  useEffect(() => { load(); }, []);

  async function toggleProvider(id: string, active: boolean) {
    try {
      await api(`/api/v1/admin/credit/providers/${id}`, { method: "PATCH", body: { active } });
      setMsg(active ? "اعتباردهنده فعال شد" : "غیرفعال شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function createPlan() {
    try {
      await api("/api/v1/admin/credit/plans", {
        body: {
          providerId: newPlan.providerId, title: newPlan.title,
          minAmount: newPlan.minAmount, maxAmount: newPlan.maxAmount,
          downPaymentPercent: newPlan.downPaymentPercent,
          monthsOptions: newPlan.months.split(",").map((s) => Number(s.trim())).filter(Boolean),
          feePercent: newPlan.feePercent, serviceFee: newPlan.serviceFee,
        },
      });
      setMsg("طرح ایجاد شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function togglePlan(id: string, active: boolean) {
    try {
      await api("/api/v1/admin/credit/plans", { method: "PATCH", body: { id, active } });
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function decide(id: string, decision: string) {
    try {
      await api(`/api/v1/admin/credit/applications/${id}/decision`, { body: { decision } });
      setMsg("تصمیم ثبت شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-black text-slate-800">اعتباردهندگان و طرح‌های اقساط</h1>
      {msg && <div className="rounded-xl bg-slate-100 px-4 py-2 text-sm text-slate-700">{msg}</div>}

      <div className="grid gap-4 lg:grid-cols-2">
        {providers.map((p) => (
          <div key={p.id} className="card p-5">
            <div className="flex items-center justify-between">
              <div>
                <b className="text-slate-800">{p.name}</b>
                <div className="text-xs text-slate-400" dir="ltr">{p.code}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`badge ${p.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{p.active ? "فعال" : "غیرفعال"}</span>
                <button onClick={() => toggleProvider(p.id, !p.active)} className="btn-outline btn-sm">
                  {p.active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                </button>
              </div>
            </div>
            {p.note && <p className="mt-2 text-xs leading-5 text-slate-500">{p.note}</p>}
            <div className="mt-3 space-y-2">
              {p.plans.map((pl) => (
                <div key={pl.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                  <div>
                    <b>{pl.title}</b>
                    <div className="text-xs text-slate-400">
                      {formatToman(pl.minAmount)} تا {formatToman(pl.maxAmount)} — پیش‌پرداخت {faNum(pl.downPaymentPercent)}٪ — کارمزد {faNum(pl.feePercent)}٪
                    </div>
                  </div>
                  <button onClick={() => togglePlan(pl.id, !pl.active)} className="btn-outline btn-sm">{pl.active ? "غیرفعال" : "فعال"}</button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="card p-5">
        <h2 className="mb-3 font-black text-slate-800">طرح اقساط جدید (داده‌محور — بخش ۱۳-۲ سند)</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <select className="input" value={newPlan.providerId} onChange={(e) => setNewPlan({ ...newPlan, providerId: e.target.value })}>
            <option value="">اعتباردهنده…</option>
            {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input className="input sm:col-span-2" placeholder="عنوان طرح" value={newPlan.title} onChange={(e) => setNewPlan({ ...newPlan, title: e.target.value })} />
          <input className="input" placeholder="کف مبلغ (تومان)" inputMode="numeric" value={newPlan.minAmount} onChange={(e) => setNewPlan({ ...newPlan, minAmount: e.target.value })} />
          <input className="input" placeholder="سقف مبلغ (تومان)" inputMode="numeric" value={newPlan.maxAmount} onChange={(e) => setNewPlan({ ...newPlan, maxAmount: e.target.value })} />
          <input className="input" placeholder="پیش‌پرداخت ٪" inputMode="numeric" value={newPlan.downPaymentPercent} onChange={(e) => setNewPlan({ ...newPlan, downPaymentPercent: Number(e.target.value) })} />
          <input className="input" placeholder="اقساط: 3,6,9,12" dir="ltr" value={newPlan.months} onChange={(e) => setNewPlan({ ...newPlan, months: e.target.value })} />
          <input className="input" placeholder="کارمزد کل ٪" inputMode="numeric" value={newPlan.feePercent} onChange={(e) => setNewPlan({ ...newPlan, feePercent: Number(e.target.value) })} />
          <input className="input" placeholder="هزینه خدمات (تومان)" inputMode="numeric" value={newPlan.serviceFee} onChange={(e) => setNewPlan({ ...newPlan, serviceFee: e.target.value })} />
        </div>
        <button onClick={createPlan} className="btn-primary mt-3">ایجاد طرح</button>
      </div>

      <div className="card overflow-x-auto">
        <h2 className="p-5 pb-3 font-black text-slate-800">درخواست‌های اعتبار</h2>
        <table className="w-full min-w-[900px]">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">سفارش</th><th className="th">شریک/طرح</th><th className="th">مبلغ هر قسط</th>
              <th className="th">تعداد اقساط</th><th className="th">وضعیت</th><th className="th">اقدام</th>
            </tr>
          </thead>
          <tbody>
            {applications.map((a) => (
              <tr key={a.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="td"><b>{a.order.code}</b><div className="text-xs text-slate-400">{formatToman(a.order.total)}</div></td>
                <td className="td text-sm">{a.provider.name}<div className="text-xs text-slate-400">{a.plan.title}</div></td>
                <td className="td">{formatToman(a.monthlyInstallment)}</td>
                <td className="td">{faNum(a.months)}</td>
                <td className="td"><StatusBadge status={a.status} label={CREDIT_FA[a.status] ?? a.status} /></td>
                <td className="td">
                  <div className="flex flex-wrap gap-1">
                    {["SUBMITTED", "UNDER_REVIEW", "ACTION_REQUIRED"].includes(a.status) ? (
                      <>
                        <button onClick={() => decide(a.id, "approve")} className="btn-primary btn-sm">تأیید</button>
                        <button onClick={() => decide(a.id, "reject")} className="btn-danger btn-sm">رد</button>
                      </>
                    ) : (
                      <Link href={`/admin/orders`} className="btn-outline btn-sm">مشاهده سفارش</Link>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {applications.length === 0 && <tr><td className="td" colSpan={6}>درخواستی ثبت نشده است</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
