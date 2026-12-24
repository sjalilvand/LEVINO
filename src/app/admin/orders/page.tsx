"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, formatToman, faNum, faDateTime, ORDER_STATUS_FA, StatusBadge, CREDIT_STATUS_FA } from "@/components/ui";
import { orderNextAction, isActionRequired, ORDER_FLOW_STEPS, ACTION_LEVEL_STYLE, ACTION_LEVEL_DOT, ACTION_LEVEL_FA } from "@/lib/order-flow";

type Row = {
  id: string; code: string; status: string; method: string; total: number;
  city: string; shippingMethod: string; createdAt: string;
  customer: { phone: string; name: string | null } | null;
  itemCount: number; provider: string | null; paymentStatus: string | null;
  paymentProvider?: string | null; creditStatus?: string | null; creditScheduleCount?: number;
};

export default function AdminOrdersPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [q, setQ] = useState("");
  const [onlyAction, setOnlyAction] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (status) params.set("status", status);
    if (method) params.set("method", method);
    if (q) params.set("q", q);
    const d = await api<{ items: Row[]; total: number; pages?: number }>(`/api/v1/admin/orders?${params}`);
    setItems(d.items);
    setTotal(d.total);
    setPages(d.pages ?? Math.max(1, Math.ceil(d.total / 20)));
  }, [page, status, method, q]);

  useEffect(() => { load(); }, [load]);

  // «اقدام بعدی» برای هر ردیف محاسبه می‌شود تا مدیر بدون ورود به جزئیات بداند چه کاری مانده
  const rows = useMemo(() => {
    const withAction = items.map((o) => ({ o, action: orderNextAction(o), required: isActionRequired(o) }));
    return onlyAction ? withAction.filter((r) => r.required) : withAction;
  }, [items, onlyAction]);

  const actionCount = useMemo(() => items.filter((o) => isActionRequired(o)).length, [items]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-black text-slate-800">سفارش‌ها ({faNum(total)})</h1>
        <button
          onClick={() => setOnlyAction((v) => !v)}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition ${onlyAction ? "bg-rose-600 text-white shadow-md shadow-rose-600/25" : "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"}`}
        >
          نیازمند اقدام من
        </button>
      </div>

      {/* راهنمای گردش کار سفارش */}
      <div className="card overflow-hidden">
        <button onClick={() => setGuideOpen((v) => !v)} className="flex w-full items-center justify-between px-5 py-3 text-right">
          <span className="text-sm font-black text-slate-800">گردش کار سفارش در LEVINO — هر مرحله چه کاری است؟</span>
          <span className="text-xs font-bold text-indigo-600">{guideOpen ? "بستن ▲" : "نمایش ▼"}</span>
        </button>
        {guideOpen && (
          <div className="border-t border-slate-100 px-5 py-4">
            <div className="flex flex-wrap items-stretch gap-2">
              {ORDER_FLOW_STEPS.map((s, i) => (
                <div key={s.key} className="flex items-center gap-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-slate-700">
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-indigo-600 text-[10px] text-white">{faNum(i + 1)}</span>
                      {s.label}
                    </div>
                    <div className="mt-1 text-[11px] leading-5 text-slate-500">{s.hint}</div>
                  </div>
                  {i < ORDER_FLOW_STEPS.length - 1 && <span className="text-slate-300">←</span>}
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-6 text-slate-400">
              وضعیت‌های ویژه: «لغو‌شده»، «منقضی‌شده» و «مرجوع‌شده» خارج از این مسیر هستند. ستون «اقدام بعدی» در جدول زیر به شما می‌گوید همین حالا چه کاری برای هر سفارش مانده است.
            </p>
          </div>
        )}
      </div>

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
        {onlyAction && actionCount > 0 && (
          <span className="badge bg-rose-50 text-rose-700">{faNum(actionCount)} سفارش در این صفحه نیازمند اقدام است</span>
        )}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[980px]">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">کد</th><th className="th">مشتری</th><th className="th">روش</th>
              <th className="th">مبلغ</th><th className="th">پرداخت</th><th className="th">وضعیت</th>
              <th className="th">اقدام بعدی</th><th className="th"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ o, action, required }) => (
              <tr key={o.id} className={`border-t border-slate-100 transition hover:bg-slate-50 ${required ? "bg-rose-50/40" : ""}`}>
                <td className="td">
                  <b>{o.code}</b>
                  <div className="text-xs text-slate-400">{faDateTime(o.createdAt)}</div>
                  <div className="text-xs text-slate-400">{faNum(o.itemCount)} قلم کالا</div>
                </td>
                <td className="td text-sm">
                  {o.customer?.name ?? "—"}
                  <div className="text-xs text-slate-400" dir="ltr">{o.customer?.phone}</div>
                </td>
                <td className="td">
                  <span className={`badge ${o.method === "CASH" ? "bg-sky-50 text-sky-700" : "bg-violet-50 text-violet-700"}`}>
                    {o.method === "CASH" ? "نقدی" : o.provider ? `اقساطی (${o.provider})` : "اقساطی"}
                  </span>
                  {o.creditStatus && (
                    <div className="mt-1"><span className="badge bg-slate-50 text-[10px] text-slate-500">{CREDIT_STATUS_FA[o.creditStatus] ?? o.creditStatus}</span></div>
                  )}
                </td>
                <td className="td font-bold">{formatToman(o.total)}</td>
                <td className="td">
                  {o.paymentStatus ? <StatusBadge status={o.paymentStatus} /> : "—"}
                  {o.paymentProvider && <div className="mt-1 text-[10px] text-slate-400">{o.paymentProvider}</div>}
                </td>
                <td className="td"><StatusBadge status={o.status} label={ORDER_STATUS_FA[o.status]} /></td>
                <td className="td">
                  <div className={`inline-flex max-w-56 items-start gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${ACTION_LEVEL_STYLE[action.level]}`}>
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${ACTION_LEVEL_DOT[action.level]}`} />
                    <span>
                      <span className="block font-black">{action.title}</span>
                      <span className="mt-0.5 block text-[10px] leading-4 opacity-80">{ACTION_LEVEL_FA[action.level]}</span>
                    </span>
                  </div>
                </td>
                <td className="td">
                  <Link href={`/admin/orders/${o.id}`} className={`btn-sm ${required ? "btn-primary" : "btn-outline"}`}>مدیریت</Link>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td className="td text-center text-slate-400" colSpan={8}>
                {onlyAction ? "سفارش نیازمند اقدامی در این صفحه نیست — عالی!" : "سفارشی یافت نشد"}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-outline btn-sm">قبلی</button>
          <span className="text-sm font-bold text-slate-500">صفحه {faNum(page)} از {faNum(pages)}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="btn-outline btn-sm">بعدی</button>
        </div>
      )}
    </div>
  );
}
