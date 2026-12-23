"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, formatToman, faNum, StatusBadge, PRODUCT_LABELS, resolveProductImage } from "@/components/ui";

type Row = {
  id: string; sku: string; nameFa: string; status: string; priceCash: number;
  mainImage: string | null; isHeavy: boolean; featured: boolean;
  brand: string; category: string; supplier: string | null; available: number;
  updatedAt: string;
};

const PRODUCT_LABELS_MAP = PRODUCT_LABELS;

export default function AdminProductsPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    try {
      const d = await api<{ items: Row[]; total: number }>(`/api/v1/admin/products?${params}`);
      setItems(d.items);
      setTotal(d.total);
    } catch (e) {
      setItems([]);
    }
    setLoading(false);
  }, [page, q, status]);

  useEffect(() => { load(); }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-black text-slate-800">محصولات ({faNum(total)})</h1>
        <div className="flex gap-2">
          <button onClick={load} className="btn-outline">بازخوانی</button>
          <Link href="/admin/products/new" className="btn-primary">+ محصول جدید</Link>
        </div>
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <input className="input max-w-64" placeholder="جست‌وجو نام/SKU…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select className="input max-w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">همه وضعیت‌ها</option>
          <option value="DRAFT">پیش‌نویس</option>
          <option value="REVIEW">در حال بررسی</option>
          <option value="PUBLISHED">منتشر‌شده</option>
          <option value="OUT_OF_STOCK">ناموجود</option>
          <option value="INACTIVE">غیرفعال</option>
        </select>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">کالا</th><th className="th">دسته/برند</th><th className="th">تأمین‌کننده</th>
              <th className="th">قیمت نقدی</th><th className="th">موجودی</th><th className="th">وضعیت</th><th className="th">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td className="td" colSpan={7}>در حال بارگذاری…</td></tr>}
            {items.map((p) => (
              <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="td">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={resolveProductImage(p.sku, p.mainImage)} alt="" className="h-12 w-12 rounded-xl bg-slate-50 object-contain p-1" />
                    <div>
                      <div className="font-bold text-slate-800">{p.nameFa}</div>
                      <div className="text-xs text-slate-400" dir="ltr">{p.sku}{p.featured ? " ★" : ""}{p.isHeavy ? " (حجیم)" : ""}</div>
                    </div>
                  </div>
                </td>
                <td className="td text-sm text-slate-500">{p.category}<br /><span className="text-xs">{p.brand}</span></td>
                <td className="td text-sm text-slate-500">{p.supplier ?? "—"}</td>
                <td className="td font-bold">{formatToman(p.priceCash)}</td>
                <td className="td">
                  <span className={`badge ${p.available <= 3 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{faNum(p.available)}</span>
                </td>
                <td className="td"><StatusBadge status={p.status} label={PRODUCT_LABELS_MAP[p.status] ?? p.status} /></td>
                <td className="td">
                  <Link href={`/admin/products/${p.id}`} className="btn-outline btn-sm">ویرایش</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-outline btn-sm">قبلی</button>
          <span className="text-sm text-slate-500">صفحه {faNum(page)} از {faNum(totalPages)}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="btn-outline btn-sm">بعدی</button>
        </div>
      )}
    </div>
  );
}
