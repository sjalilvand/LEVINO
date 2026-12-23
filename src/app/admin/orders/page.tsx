"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, formatToman, faNum, faDateTime, ORDER_STATUS_FA, StatusBadge } from "@/components/ui";

type Row = {
  id: string; code: string; status: string; method: string; total: number;
  city: string; shippingMethod: string; createdAt: string;
  customer: { phone: string; name: string | null } | null;
  itemCount: number; provider: string | null; paymentStatus: string | null;
};

export default function AdminOrdersPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (status) params.set("status", status);
    if (method) params.set("method", method);
    if (q) params.set("q", q);
    const d = await api<{ items: Row[]; total: number }>(`/api/v1/admin/orders?${params}`);
    setItems(d.items);
    setTotal(d.total);
  }, [page, status, method, q]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-slate-800">سفارش‌ها ({faNum(total)})</h1>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <input className="input max-w-56" placeholder="کد سفارش یا شهر…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select className="input max-w-48" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">همه وضعیت‌ها</option>
          {Object.entries(ORDER_STATUS_FA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="input max-w-40" value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }}>
          <option value="">همه روش‌ها</option>
          <option value="CASH">نقدی</option>
          <option value="INSTALLMENT">اقساطی</option>
        </select>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px]">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">کد</th><th className="th">مشتری</th><th className="th">روش</th>
              <th className="th">مبلغ</th><th className="th">شهر</th><th className="th">پرداخت</th><th className="th">وضعیت</th><th className="th"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((o) => (
              <tr key={o.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="td">
                  <b>{o.code}</b>
                  <div className="text-xs text-slate-400">{faDateTime(o.createdAt)}</div>
                </td>
                <td className="td text-sm">
                  {o.customer?.name ?? "—"}
                  <div className="text-xs text-slate-400" dir="ltr">{o.customer?.phone}</div>
                </td>
                <td className="td">
                  <span className={`badge ${o.method === "CASH" ? "bg-sky-50 text-sky-700" : "bg-violet-50 text-violet-700"}`}>
                    {o.method === "CASH" ? "نقدی" : o.provider ? `اقساطی (${o.provider})` : "اقساطی"}
                  </span>
                </td>
                <td className="td font-bold">{formatToman(o.total)}</td>
                <td className="td text-sm">{o.city}</td>
                <td className="td">{o.paymentStatus ? <StatusBadge status={o.paymentStatus} /> : "—"}</td>
                <td className="td"><StatusBadge status={o.status} label={ORDER_STATUS_FA[o.status]} /></td>
                <td className="td"><Link href={`/admin/orders/${o.id}`} className="btn-outline btn-sm">مدیریت</Link></td>
              </tr>
            ))}
            {items.length === 0 && <tr><td className="td" colSpan={8}>سفارشی یافت نشد</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
