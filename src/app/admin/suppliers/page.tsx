"use client";

import { useEffect, useState } from "react";
import { api, faNum, StatusBadge } from "@/components/ui";

type Supplier = {
  id: string; code: string; name: string; legalName: string | null; phone: string | null;
  email: string | null; address: string | null; website: string | null;
  commissionPercent: number; settlementPeriodDays: number; status: string; notes: string | null;
  users: { user: { phone: string; name: string | null } }[];
  contracts: { id: string; title: string; startDate: string; endDate: string; commissionPercent: number }[];
  warehouses: { id: string; name: string; city: string | null }[];
  productsCount: number;
};

export default function AdminSuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [form, setForm] = useState({ code: "", name: "", legalName: "", phone: "", email: "", address: "", website: "", commissionPercent: 6, settlementPeriodDays: 30, notes: "" });
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const d = await api<{ suppliers: Supplier[] }>("/api/v1/admin/suppliers");
    setSuppliers(d.suppliers);
  }
  useEffect(() => { load(); }, []);

  async function create() {
    setMsg(null);
    try {
      await api("/api/v1/admin/suppliers", { body: form });
      setMsg("تأمین‌کننده ثبت شد و انبار اختصاصی ساخته شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function setStatus(s: Supplier, status: string) {
    try {
      await api(`/api/v1/admin/suppliers?id=${s.id}`, { method: "PATCH", body: { status } });
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-black text-slate-800">کارخانه‌ها و تأمین‌کنندگان</h1>
      {msg && <div className="rounded-xl bg-slate-100 px-4 py-2 text-sm text-slate-700">{msg}</div>}

      <div className="space-y-3">
        {suppliers.map((s) => (
          <div key={s.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <b className="text-slate-800">{s.name}</b>
                <span className="badge ml-2 bg-slate-100 text-slate-500" dir="ltr">{s.code}</span>
                <span className={`badge ml-2 ${s.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
                  {s.status === "ACTIVE" ? "فعال" : "معلق"}
                </span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setStatus(s, s.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE")} className="btn-outline btn-sm">
                  {s.status === "ACTIVE" ? "تعلیق فید و فروش" : "فعال‌سازی"}
                </button>
              </div>
            </div>
            <div className="mt-3 grid gap-3 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
              <div>حقوقی: {s.legalName ?? "—"}</div>
              <div>کمیسیون: {faNum(s.commissionPercent)}٪ — تسویه: {faNum(s.settlementPeriodDays)} روزه</div>
              <div>تلفن: <span dir="ltr">{s.phone ?? "—"}</span> — {s.email ?? ""}</div>
              <div>محصولات: {faNum(s.productsCount)}</div>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {s.warehouses.map((w) => <span key={w.id} className="badge bg-slate-100 text-slate-600">انبار: {w.name}</span>)}
              {s.users.map((u) => <span key={u.user.phone} className="badge bg-sky-50 text-sky-700">کاربر: {u.user.name ?? u.user.phone}</span>)}
              {s.contracts.map((c) => <span key={c.id} className="badge bg-emerald-50 text-emerald-700">قرارداد: {c.title}</span>)}
            </div>
          </div>
        ))}
      </div>

      <div className="card p-5">
        <h2 className="mb-3 font-black text-slate-800">ثبت کارخانه / تأمین‌کننده جدید</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <input className="input" dir="ltr" placeholder="کد (SUP-...)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          <input className="input" placeholder="نام تجاری" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className="input sm:col-span-2" placeholder="نام حقوقی" value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} />
          <input className="input" dir="ltr" placeholder="تلفن" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <input className="input" dir="ltr" placeholder="ایمیل" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className="input" dir="ltr" placeholder="وب‌سایت" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
          <input className="input" inputMode="numeric" placeholder="کمیسیون ٪" value={form.commissionPercent} onChange={(e) => setForm({ ...form, commissionPercent: Number(e.target.value) })} />
          <input className="input sm:col-span-2" placeholder="نشانی" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <input className="input" inputMode="numeric" placeholder="دوره تسویه (روز)" value={form.settlementPeriodDays} onChange={(e) => setForm({ ...form, settlementPeriodDays: Number(e.target.value) })} />
          <button onClick={create} className="btn-primary">ثبت تأمین‌کننده</button>
        </div>
      </div>
    </div>
  );
}
