"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductCard, api, faNum, type ProductCardData } from "@/components/ui";

type Cat = { slug: string; name: string; icon: string | null; count: number; children: { slug: string; name: string; count: number; attributes: AttrDef[] }[] };
type AttrDef = { key: string; name: string; type: string; unit: string | null; options: string[] | null; isFilterable: boolean };
type Brand = { id: string; name: string };
type Resp = { items: ProductCardData[]; total: number; page: number; pageSize: number };

function ProductsContent() {
  const sp = useSearchParams();
  const [cats, setCats] = useState<Cat[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [data, setData] = useState<Resp | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [page, setPage] = useState(1);

  // فیلترها
  const [category, setCategory] = useState(sp.get("category") ?? "");
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [sort, setSort] = useState(sp.get("sort") ?? "newest");
  const [inStock, setInStock] = useState(false);
  const [attrFilters, setAttrFilters] = useState<Record<string, string>>({});

  useEffect(() => {
    api<{ categories: Cat[] }>("/api/v1/categories").then((d) => setCats(d.categories)).catch(() => {});
    api<{ brands: Brand[] }>("/api/v1/brands").then((d) => setBrands(d.brands)).catch(() => {});
  }, []);

  const activeLeaf = useMemo(() => {
    for (const g of cats) {
      const leaf = g.children.find((c) => c.slug === category);
      if (leaf) return leaf;
    }
    return null;
  }, [cats, category]);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    selectedBrands.forEach((b) => params.append("brand", b));
    if (min) params.set("min", min);
    if (max) params.set("max", max);
    if (sort) params.set("sort", sort);
    if (inStock) params.set("instock", "1");
    for (const [k, v] of Object.entries(attrFilters)) if (v) params.set(`attr.${k}`, v);
    params.set("page", String(page));
    params.set("pageSize", "12");
    try {
      const d = await api<Resp>(`/api/v1/products?${params.toString()}`);
      setData(d);
    } catch {
      setData({ items: [], total: 0, page: 1, pageSize: 12 });
    }
    setLoading(false);
  }, [q, category, selectedBrands, min, max, sort, inStock, attrFilters, page]);

  useEffect(() => { load(); }, [load]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px,1fr]">
      {/* ستون فیلتر */}
      <aside className="space-y-4">
        <div className="card p-4">
          <div className="label">جست‌وجو</div>
          <input className="input" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="نام محصول…" />
        </div>

        <div className="card p-4">
          <div className="label">دسته‌ها</div>
          <button
            onClick={() => { setCategory(""); setAttrFilters({}); setPage(1); }}
            className={`mb-2 block w-full rounded-xl px-3 py-2 text-right text-sm font-semibold ${!category ? "bg-emerald-50 text-emerald-700" : "hover:bg-slate-50"}`}
          >
            همه دسته‌ها
          </button>
          {cats.map((g) => (
            <div key={g.slug} className="mb-2">
              <div className="px-3 text-xs font-bold text-slate-400">{g.name}</div>
              {g.children.map((leaf) => (
                <button
                  key={leaf.slug}
                  onClick={() => { setCategory(leaf.slug); setAttrFilters({}); setPage(1); }}
                  className={`block w-full rounded-xl px-3 py-2 text-right text-sm ${category === leaf.slug ? "bg-emerald-50 font-bold text-emerald-700" : "hover:bg-slate-50"}`}
                >
                  {leaf.name} <span className="text-xs text-slate-400">({faNum(leaf.count)})</span>
                </button>
              ))}
            </div>
          ))}
        </div>

        {activeLeaf?.attributes.filter((a) => a.isFilterable).length ? (
          <div className="card p-4">
            <div className="label">فیلتر ویژگی‌های {activeLeaf.name}</div>
            {activeLeaf.attributes.filter((a) => a.isFilterable).map((a) => (
              <div key={a.key} className="mb-3">
                <div className="mb-1 text-xs font-semibold text-slate-600">{a.name}{a.unit ? ` (${a.unit})` : ""}</div>
                {a.type === "ENUM" || a.type === "BOOLEAN" ? (
                  <select
                    className="input"
                    value={attrFilters[a.key] ?? ""}
                    onChange={(e) => { setAttrFilters({ ...attrFilters, [a.key]: e.target.value }); setPage(1); }}
                  >
                    <option value="">همه</option>
                    {(a.type === "BOOLEAN"
                      ? [{ v: "true", l: "دارد" }, { v: "false", l: "ندارد" }]
                      : (a.options ?? []).map((o) => ({ v: o, l: o }))
                    ).map((o) => (
                      <option key={o.v} value={o.v}>{o.l}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="input"
                    type="number"
                    placeholder="مقدار دقیق"
                    value={attrFilters[a.key] ?? ""}
                    onChange={(e) => { setAttrFilters({ ...attrFilters, [a.key]: e.target.value }); setPage(1); }}
                  />
                )}
              </div>
            ))}
          </div>
        ) : null}

        <div className="card p-4">
          <div className="label">برند</div>
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {brands.map((b) => (
              <label key={b.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={selectedBrands.includes(b.id)}
                  onChange={(e) => {
                    setSelectedBrands(e.target.checked ? [...selectedBrands, b.id] : selectedBrands.filter((x) => x !== b.id));
                    setPage(1);
                  }}
                />
                {b.name}
              </label>
            ))}
          </div>
        </div>

        <div className="card p-4">
          <div className="label">محدوده قیمت (تومان)</div>
          <div className="flex gap-2">
            <input className="input" inputMode="numeric" placeholder="از" value={min} onChange={(e) => { setMin(e.target.value); setPage(1); }} />
            <input className="input" inputMode="numeric" placeholder="تا" value={max} onChange={(e) => { setMax(e.target.value); setPage(1); }} />
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={inStock} onChange={(e) => { setInStock(e.target.checked); setPage(1); }} />
            فقط کالاهای موجود
          </label>
        </div>
      </aside>

      {/* نتایج */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-500">
            {data ? `${faNum(data.total)} محصول یافت شد` : "در حال بارگذاری…"}
          </div>
          <select className="input max-w-48" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="newest">جدیدترین</option>
            <option value="price_asc">ارزان‌ترین</option>
            <option value="price_desc">گران‌ترین</option>
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="card h-72 animate-pulse bg-slate-100" />
            ))}
          </div>
        ) : data && data.items.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {data.items.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        ) : (
          <div className="card p-10 text-center text-slate-500">محصولی با این فیلترها یافت نشد</div>
        )}

        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-2">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-outline btn-sm">قبلی</button>
            <span className="text-sm text-slate-500">صفحه {faNum(page)} از {faNum(totalPages)}</span>
            <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="btn-outline btn-sm">بعدی</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="card p-8 text-center text-slate-400">در حال بارگذاری…</div>}>
      <ProductsContent />
    </Suspense>
  );
}
