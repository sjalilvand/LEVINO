"use client";

import { useEffect, useState } from "react";
import { api, faNum } from "@/components/ui";

type UserRow = {
  id: string; phone: string; name: string | null; role: string; isActive: boolean;
  supplier: string | null; orders: number;
};

const ROLES = ["ADMIN", "CATALOG", "SUPPLIER", "FINANCE", "WAREHOUSE", "SUPPORT", "ORG_ADMIN", "OBSERVER", "CUSTOMER"];
const ROLE_LABELS: Record<string, string> = {
  ADMIN: "مدیر کل", CATALOG: "مدیر کاتالوگ", SUPPLIER: "کاربر کارخانه", FINANCE: "کارشناس مالی",
  WAREHOUSE: "انبار/ارسال", SUPPORT: "پشتیبانی", ORG_ADMIN: "مدیر سازمانی", OBSERVER: "ناظر", CUSTOMER: "مشتری",
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [chargeTarget, setChargeTarget] = useState<UserRow | null>(null);
  const [chargeAmount, setChargeAmount] = useState("");
  const [chargeNote, setChargeNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const d = await api<{ users: UserRow[] }>("/api/v1/admin/users");
    setUsers(d.users);
  }
  useEffect(() => { load(); }, []);

  async function update(id: string, body: { role?: string; isActive?: boolean }) {
    setMsg(null);
    try {
      await api(`/api/v1/admin/users/${id}`, { method: "PATCH", body });
      setMsg("به‌روزرسانی شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function chargeWallet() {
    if (!chargeTarget || !chargeAmount.trim()) return;
    setBusy(true);
    try {
      await api(`/api/v1/admin/users/${chargeTarget.id}/wallet`, {
        body: { amountToman: chargeAmount, note: chargeNote || undefined },
      });
      setMsg(`کیف پول ${chargeTarget.name ?? chargeTarget.phone} با مبلغ ${chargeAmount} تومان به‌روزرسانی شد`);
      setChargeTarget(null);
      setChargeAmount("");
      setChargeNote("");
    } catch (e) {
      setMsg((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-slate-800">کاربران و نقش‌ها (RBAC)</h1>
      {msg && <div className="rounded-xl bg-slate-100 px-4 py-2 text-sm text-slate-700">{msg}</div>}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead className="bg-slate-50">
            <tr><th className="th">موبایل</th><th className="th">نام</th><th className="th">نقش</th><th className="th">کارخانه</th><th className="th">سفارش‌ها</th><th className="th">وضعیت</th><th className="th"></th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="td font-bold" dir="ltr">{u.phone}</td>
                <td className="td">{u.name ?? "—"}</td>
                <td className="td">
                  <select
                    className="input max-w-40" value={u.role}
                    onChange={(e) => update(u.id, { role: e.target.value })}
                  >
                    {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                  </select>
                </td>
                <td className="td text-sm">{u.supplier ?? "—"}</td>
                <td className="td">{faNum(u.orders)}</td>
                <td className="td">
                  <span className={`badge ${u.isActive ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                    {u.isActive ? "فعال" : "غیرفعال"}
                  </span>
                </td>
                <td className="td">
                  <div className="flex flex-wrap gap-1">
                    <button onClick={() => setChargeTarget(u)} className="btn-outline btn-sm">کیف پول</button>
                    <button onClick={() => update(u.id, { isActive: !u.isActive })} className="btn-outline btn-sm">
                      {u.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-400">
        الزام سند: کاربر هر کارخانه فقط اطلاعات همان کارخانه را می‌بیند؛ تغییر حساب تسویه و تأیید مرجوعی مالی مجوز جداگانه دارد.
      </p>

      {/* مودال شارژ کیف پول (دیجی‌پی) */}
      {chargeTarget && (
        <div className="fixed inset-0 z-[70] grid place-items-center p-4">
          <div className="absolute inset-0 bg-slate-950/50" onClick={() => setChargeTarget(null)} />
          <div className="card relative w-full max-w-md space-y-4 p-6">
            <h2 className="font-black text-slate-800">شارژ کیف پول — {chargeTarget.name ?? chargeTarget.phone}</h2>
            <div>
              <label className="label">مبلغ به تومان (منفی = کسر)</label>
              <input className="input" dir="ltr" placeholder="مثلاً 500000 یا -200000" value={chargeAmount} onChange={(e) => setChargeAmount(e.target.value)} />
            </div>
            <div>
              <label className="label">یادداشت (اختیاری)</label>
              <input className="input" placeholder="دلیل شارژ/اصلاح" value={chargeNote} onChange={(e) => setChargeNote(e.target.value)} />
            </div>
            <p className="text-[11px] text-slate-400">کاربر با اعلان از شارژ مطلع می‌شود و در تسویه‌حساب نقدی می‌تواند موجودی را مصرف کند.</p>
            <div className="flex gap-2">
              <button onClick={chargeWallet} disabled={busy || !chargeAmount.trim()} className="btn-primary flex-1 disabled:opacity-40">ثبت</button>
              <button onClick={() => setChargeTarget(null)} className="btn-outline">انصراف</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
