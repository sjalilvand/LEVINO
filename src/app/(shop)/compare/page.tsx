"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, formatToman, resolveProductImage } from "@/components/ui";

type P = {
  id: string; sku: string; nameFa: string; priceCash: number; priceMarket: number | null;
  mainImage: string | null; warrantyMonths: number | null; brand: { name: string };
  attributes: { key: string; name: string; value: string; unit: string | null }[];
};

const MAX = 4;

function CompareContent() {
  const sp = useSearchParams();
  const ids = (sp.get("ids") ?? "").split(",").filter(Boolean).slice(0, MAX);
  const [products, setProducts] = useState<P[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all(ids.map((id) => api<P>(`/api/v1/products/${id}`).catch(() => null)))
      .then((list) => setProducts(list.filter(Boolean) as P[]))
      .finally(() => setLoading(false));
  }, [sp]);

  const attrKeys = [...new Set(products.flatMap((p) => p.attributes.map((a) => a.key)))];

  if (!loading && products.length === 0) {
    return (
      <div className="card p-10 text-center">
        <div className="font-bold text-slate-700">محصولی برای مقایسه انتخاب نشده است</div>
        <p className="mt-2 text-sm text-slate-500">از صفحه محصولات تا ۴ کالای هم‌دسته را برای مقایسه انتخاب کنید.</p>
        <Link href="/products" className="btn-primary mt-4 inline-flex">فهرست محصولات</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-slate-900">مقایسه محصولات ({products.length} از {MAX})</h1>
      <div className="card overflow-x-auto p-2">
        <table className="w-full min-w-[720px]">
          <thead>
            <tr>
              <th className="th w-40">ویژگی</th>
              {products.map((p) => (
                <th key={p.id} className="th">
                  <Link href={`/products/${p.sku}`} className="flex flex-col items-center gap-2 hover:text-indigo-700">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={resolveProductImage(p.sku, p.mainImage)} alt={p.nameFa} className="h-20 w-20 rounded-2xl bg-slate-50 object-contain p-1.5" />
                    <span className="line-clamp-2 max-w-36 text-xs font-bold leading-5">{p.nameFa}</span>
                    <span className="font-black text-indigo-700">{formatToman(p.priceCash)}</span>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-slate-100"><td className="td text-slate-500">برند</td>{products.map((p) => <td key={p.id} className="td">{p.brand.name}</td>)}</tr>
            <tr className="border-t border-slate-100 bg-slate-50"><td className="td text-slate-500">قیمت بازار</td>{products.map((p) => <td key={p.id} className="td">{p.priceMarket ? formatToman(p.priceMarket) : "—"}</td>)}</tr>
            <tr className="border-t border-slate-100"><td className="td text-slate-500">ضمانت</td>{products.map((p) => <td key={p.id} className="td">{p.warrantyMonths ? `${p.warrantyMonths} ماه` : "—"}</td>)}</tr>
            {attrKeys.map((key, idx) => (
              <tr key={key} className={`border-t border-slate-100 ${idx % 2 === 1 ? "bg-slate-50" : ""}`}>
                <td className="td text-slate-500">{products[0].attributes.find((a) => a.key === key)?.name ?? key}</td>
                {products.map((p) => (
                  <td key={p.id} className="td">
                    {(() => {
                      const a = p.attributes.find((x) => x.key === key);
                      return a ? `${a.value}${a.unit ? ` ${a.unit}` : ""}` : "—";
                    })()}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="card p-8 text-center text-slate-400">در حال بارگذاری…</div>}>
      <CompareContent />
    </Suspense>
  );
}
