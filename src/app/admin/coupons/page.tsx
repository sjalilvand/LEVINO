"use client";

import { useEffect, useState } from "react";
import { api, formatToman, faNum, StatusBadge } from "@/components/ui";

type Coupon = {
  id: string; code: string; type: string; value: number; minCart: number; maxDiscount: number | null;
  startsAt: string; expiresAt: string | null; usageLimit: number | null; usedCount: number; active: boolean;
};

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [form, setForm] = useState({ code: "", type: "PERCENT", value: 10, minCart: "", maxDiscount: "", expiresDays: 60, usageLimit: 1000 });
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const d = await api<{ coupons: Coupon[] }>("/api/v1/admin/coupons");
    setCoupons(d.coupons);
  }
  useEffect(() => { load(); }, []);

  async function create() {
    setMsg(null);
    try {
      await api("/api/v1/admin/coupons", {
        body: {
          code: form.code, type: form.type, value: form.value,
          minCart: form.minCart || undefined,
          maxDiscount: form.maxDiscount || undefined,
          expiresAt: new Date(Date.now() + form.expiresDays * 86400000).toISOString(),
          usageLimit: form.usageLimit || undefined,
        },
      });
      setMsg("کد تخفیف ایجاد شد");
      await load();
    } catch (e) { setMsg((e as Error).message); }
  }

  async function toggle(c: Coupon) {
    await api("/api/v1/admin/coupons", { method: "PATCH", body: { id: c.id, active: !c.active } });
    await load();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-slate-800">کدهای تخفیف</h1>
      {msg && <div className="rounded-xl bg-slate-100 px-4 py-2 text-sm text-slate-700">{msg}</div>}

      <div className="card p-5">
        <div className="grid gap-3 sm:grid-cols-6">
          <input className="input" dir="ltr" placeholder="CODE" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="PERCENT">درصدی</option>
            <option value="AMOUNT">مبلغی (تومان)</option>
          </select>
          <input className="input" inputMode="numeric" placeholder="مقدار" value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} />
          <input className="input" inputMode="numeric" placeholder="حداقل سبد (تومان)" value={form.minCart} onChange={(e) => setForm({ ...form, minCart: e.target.value })} />
          <input className="input" inputMode="numeric" placeholder="سقف تخفیف (تومان)" value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} />
          <button onClick={create} className="btn-primary">ایجاد</button>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead className="bg-slate-50">
            <tr><th className="th">کد</th><th className="th">نوع</th><th className="th">مقدار</th><th className="th">حداقل سبد</th><th className="th">سقف</th><th className="th">مصرف</th><th className="th">وضعیت</th><th className="th"></th></tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.id} className="border-t border-slate-100">
                <td className="td font-black" dir="ltr">{c.code}</td>
                <td className="td">{c.type === "PERCENT" ? "درصدی" : "مبلغی"}</td>
                <td className="td">{c.type === "PERCENT" ? `${faNum(c.value)}٪` : formatToman(c.value)}</td>
                <td className="td">{formatToman(c.minCart)}</td>
                <td className="td">{c.maxDiscount ? formatToman(c.maxDiscount) : "—"}</td>
                <td className="td">{faNum(c.usedCount)}{c.usageLimit ? ` / ${faNum(c.usageLimit)}` : ""}</td>
                <td className="td"><span className={`badge ${c.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{c.active ? "فعال" : "غیرفعال"}</span></td>
                <td className="td"><button onClick={() => toggle(c)} className="btn-outline btn-sm">{c.active ? "غیرفعال" : "فعال"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
